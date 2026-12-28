import * as THREE from 'three';

/**
 * AI 设计"进行中 / 已应用"三维特效（1:1 移植自 texiao/src/three/garmentEffects.ts）。
 * 只迁移这一套效果本身：服装材质上的扫描/编织光栅着色器、服装周围的双扫描环、
 * 螺旋上升粒子（编辑中）、完成态顶部往下的珍珠结晶扫光 + 双层轮廓光环 + 地面涟漪 + 爆裂粒子。
 * texiao 的其他功能（UI 面板、相机预设等）不在本次迁移范围内。
 *
 * 和 texiao 原版相比，唯一的结构性调整：
 * - texiao 里服装固定按一个已知高度的参考模型摆放在世界坐标 0.05~2.16 之间，所以着色器
 *   直接把这两个数字写死在 GLSL 里做归一化。这里的服装模型大小/位置因款式而异，所以改成
 *   uFxYMin / uFxYMax 两个 uniform，由调用方在模型包围盒算出来后用 setYRange(min, max)
 *   动态设置（通常传服装模型包围盒的世界 Y 范围）。
 * - 扫描环 / 粒子仍然沿用 texiao 原始的本地坐标系数（RING_Y_MIN/RING_Y_MAX），因为它们的
 *   group 会整体挂在 ground 的 stageGroup（通过 overlayGroup）下，自动继承 texiao 同款的
 *   "参考身高"缩放与定位，不需要额外换算。
 */

const RING_Y_MIN = 0.05;
const RING_Y_MAX = 2.16;

/**
 * texiao 调试面板"特效"里的 4 个光效色调预设（1:1 移植自 types.ts 的 EFFECT_ACCENT_OPTIONS）。
 * 只迁移数据和解析逻辑，不带 UI：调用方自己决定何时、用哪个预设调用 setGarmentEffectAccentPreset。
 */
export const EFFECT_ACCENT_OPTIONS = [
  { id: 'cyan', label: '冰蓝光效', hex: '#4de3ff' },
  { id: 'gold', label: '流金光效', hex: '#f5cb6e' },
  { id: 'violet', label: '极光紫', hex: '#a98cff' },
  { id: 'trim', label: '跟随滚边', hex: '' },
];

/**
 * 把预设 id 解析成实际 hex；'trim' 时跟随当前服装滚边色（需要调用方传入 trimColorHex）。
 */
export function resolveEffectAccentHex(accentId, trimColorHex) {
  if (accentId === 'trim') return trimColorHex || DEFAULT_ACCENT_HEX;
  const option = EFFECT_ACCENT_OPTIONS.find((o) => o.id === accentId);
  return option?.hex || DEFAULT_ACCENT_HEX;
}

const _tmpColor = new THREE.Color();
// 按反馈换色：AI 进行中特效使用冰蓝色；完成态保留暖粉紫基调
export const DEFAULT_ACCENT_HEX = '#4de3ff';
const _completeBaseColor = new THREE.Color('#ffc4e1');
const _completeAccentColor = new THREE.Color('#a98cff');
const COMPLETE_ACCENT_MIX = 0.18;
// 粒子固定大小，并在上一版基础上再调大一点，保证在镜头里清晰可见
const EDIT_PARTICLE_SIZE = 10.0;
const BURST_PARTICLE_SIZE = 9.5;

/**
 * 把扫描/编织光栅 + 完成扫光着色器注入到服装 PBR 材质里（非破坏性：只追加 emissive 贡献）。
 */
function attachGarmentFxShader(mat, shared) {
  const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return `${base}|jersey-ai-fx-v1`;
  };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFxTime = shared.uFxTime;
    shader.uniforms.uFxEditMix = shared.uFxEditMix;
    shader.uniforms.uFxScanY = shared.uFxScanY;
    shader.uniforms.uFxCompleteProg = shared.uFxCompleteProg;
    shader.uniforms.uFxCompleteMix = shared.uFxCompleteMix;
    shader.uniforms.uFxCompleteHalo = shared.uFxCompleteHalo;
    shader.uniforms.uFxEditColor = shared.uFxEditColor;
    shader.uniforms.uFxCompleteColor = shared.uFxCompleteColor;
    shader.uniforms.uFxYMin = shared.uFxYMin;
    shader.uniforms.uFxYMax = shared.uFxYMax;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFxWorldPos;
        varying vec3 vFxWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 fxWp = modelMatrix * vec4(transformed, 1.0);
        vFxWorldPos = fxWp.xyz;
        vFxWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFxTime;
        uniform float uFxEditMix;
        uniform float uFxScanY;
        uniform float uFxCompleteProg;
        uniform float uFxCompleteMix;
        uniform float uFxCompleteHalo;
        uniform vec3 uFxEditColor;
        uniform vec3 uFxCompleteColor;
        uniform float uFxYMin;
        uniform float uFxYMax;
        varying vec3 vFxWorldPos;
        varying vec3 vFxWorldNormal;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uFxEditMix > 0.002 || uFxCompleteMix > 0.002 || uFxCompleteHalo > 0.002) {
          vec3 fxViewDir = normalize(cameraPosition - vFxWorldPos);
          vec3 fxN = normalize(vFxWorldNormal);
          float fxNdotV = abs(dot(fxN, fxViewDir));
          float fxFresnel = pow(clamp(1.0 - fxNdotV, 0.0, 1.0), 2.3);

          // 服装模型实际世界 Y 范围按 uFxYMin/uFxYMax 归一化（而不是 texiao 写死的常量），
          // 这样不管服装模型多大/摆在哪，扫描效果都能正确铺满整件衣服。
          float fxAbsY = abs(vFxWorldPos.y);
          float fxYSpan = max(uFxYMax - uFxYMin, 0.0001);
          float fxNormY = clamp((fxAbsY - uFxYMin) / fxYSpan, 0.0, 1.0);

          vec3 fxGlow = vec3(0.0);

          // ---- 1. AI 编辑中：光学扫描波 + 微缝纫网格 + 菲涅尔呼吸 ----
          if (uFxEditMix > 0.002) {
            float dScan = fxNormY - uFxScanY;
            float sharpLine = exp(-(dScan * dScan) / 0.00055);
            float haloBand = exp(-(dScan * dScan) / 0.016);
            float ripple = 0.5 + 0.5 * sin(fxNormY * 42.0 - uFxTime * 6.5);

            // 按反馈网格太疏、格子太大，把频率从 14 提到 24，格子更密更小
            float gA = abs(fract((vFxWorldPos.x + vFxWorldPos.z) * 24.0 + uFxTime * 0.22) - 0.5);
            float gB = abs(fract((fxAbsY - vFxWorldPos.x * 0.55) * 24.0 - uFxTime * 0.16) - 0.5);
            float lattice = 1.0 - smoothstep(0.02, 0.065, min(gA, gB));

            float breathe = 0.72 + 0.28 * sin(uFxTime * 3.4);
            float scanCore = sharpLine * 1.35 + haloBand * (0.28 + 0.10 * ripple);
            float gridContribution = lattice * (haloBand * 0.95 + fxFresnel * 0.35 + 0.07);
            float rimContribution = fxFresnel * (0.48 * breathe + haloBand * 0.55);

            vec3 editTint = mix(uFxEditColor, vec3(1.0), sharpLine * 0.42);
            fxGlow += editTint * (scanCore + gridContribution + rimContribution) * uFxEditMix;
          }

          // ---- 2. AI 应用完成：顶部往下的珍珠结晶扫光 + 服装轮廓光环 ----
          // 参考 texiao 完成态：扫光柔和通透、轮廓带一圈 bloom 光环；
          // 这里把"衣身扫光"和"轮廓光环"拆成两套包络，并压低峰值避免服装通道
          // NoToneMapping 下高光直接死白，让粉紫主题的光环层次更细腻。
          if (uFxCompleteMix > 0.002 || uFxCompleteHalo > 0.002) {
            float sweepY = 1.15 - uFxCompleteProg * 1.35;
            float dDone = fxNormY - sweepY;
            float sweepCore = exp(-(dDone * dDone) / 0.0018);
            float sweepEdge = exp(-(dDone * dDone) / 0.014);
            float sweepTrail = smoothstep(-0.26, 0.0, dDone) * exp(-max(0.0, dDone) * 5.2);

            vec3 haloSoftTint = mix(uFxCompleteColor, vec3(1.0), 0.20);
            vec3 haloCoreTint = mix(uFxCompleteColor, vec3(1.0), 0.58);
            vec3 sweepTint = mix(uFxCompleteColor, vec3(1.0), sweepCore * 0.55);

            // 衣身扫光：柔和主带 + 两侧光晕 + 已扫过区域的余晖 + 细结晶闪点
            float sparkle = pow(0.5 + 0.5 * sin(vFxWorldPos.x * 34.0 + fxAbsY * 27.0 + uFxTime * 10.0), 6.0);
            vec3 sweepGlow = sweepTint * (sweepCore * 1.0 + sweepEdge * 0.24)
              + haloSoftTint * (sweepTrail * 0.30)
              + haloCoreTint * (sparkle * sweepTrail * 0.18);
            fxGlow += sweepGlow * uFxCompleteMix;

            // 服装轮廓光环：宽幅柔光 + 细锐描边双层菲涅尔（比 texiao 的单层轮廓更通透），
            // 沿衣身缓慢流动的珠光微闪 + 扫描带经过时的轮廓提亮
            float rimSoft = pow(clamp(1.0 - fxNdotV, 0.0, 1.0), 1.45);
            float rimCrisp = pow(clamp(1.0 - fxNdotV, 0.0, 1.0), 3.4);
            float rimShimmer = 0.78 + 0.22 * sin(vFxWorldPos.x * 8.5 + fxAbsY * 6.0 + uFxTime * 3.0 - fxNdotV * 4.0);
            float rimSweepBoost = 1.0 + sweepCore * 1.05 + sweepEdge * 0.32;
            vec3 rimGlow = haloSoftTint * (rimSoft * 0.34) + haloCoreTint * (rimCrisp * 0.66);
            fxGlow += rimGlow * rimShimmer * rimSweepBoost * uFxCompleteHalo * 0.62;
          }

          totalEmissiveRadiance += fxGlow;
        }`
      );
  };
  mat.needsUpdate = true;
}

/**
 * 给倒影材质叠加载入 texiao1 玻璃地面的 Beer-Lambert 倒影衰减。
 * 与 attachGarmentFxShader 分开实现，便于保留源材质已有的 onBeforeCompile（纹理注入 + AI 特效）后再叠加。
 * 额外 uniform uReflFloorY / uReflInvScale / uReflOrigin 用于把当前非同归一化服装模型的世界坐标
 * 映射回舞台局部坐标（texiao1 中原模型地面在 y=0、缩放为 1、中心在原点）。
 */
export function attachReflectionFadeShader(mat, reflectionFade) {
  const prevOnBeforeCompile = mat.onBeforeCompile;
  const prevCacheKey = mat.customProgramCacheKey;

  mat.customProgramCacheKey = function () {
    const base = prevCacheKey ? prevCacheKey.call(this) : '';
    return `${base}|jersey-refl-fade-v1`;
  };

  mat.onBeforeCompile = function (shader, renderer) {
    if (prevOnBeforeCompile) prevOnBeforeCompile.call(this, shader, renderer);

    shader.uniforms.uReflBaseColor = reflectionFade.uReflBaseColor;
    shader.uniforms.uReflFadeRate = reflectionFade.uReflFadeRate;
    shader.uniforms.uReflStrength = reflectionFade.uReflStrength;
    shader.uniforms.uReflFloorY = reflectionFade.uReflFloorY;
    shader.uniforms.uReflInvScale = reflectionFade.uReflInvScale;
    shader.uniforms.uReflOrigin = reflectionFade.uReflOrigin;

    // 源材质 hook 通常已注入 vFxWorldPos（AI 特效），这里兜底防止材质未打特效补丁时编译失败
    if (!shader.fragmentShader.includes('varying vec3 vFxWorldPos')) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vFxWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 fxReflWp = modelMatrix * vec4(transformed, 1.0);
          vFxWorldPos = fxReflWp.xyz;`
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFxWorldPos;`
      );
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uReflBaseColor;
        uniform float uReflFadeRate;
        uniform float uReflStrength;
        uniform float uReflFloorY;
        uniform float uReflInvScale;
        uniform vec2 uReflOrigin;`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `{
          // Physical Beer-Lambert exponential absorption inside smoked optical glass.
          // Mapped to stage-local units so non-normalized jersey models match texiao1 parity.
          float reflDepth = max(0.0, (uReflFloorY - vFxWorldPos.y) * uReflInvScale);
          float beerFade = exp(-reflDepth * uReflFadeRate) * uReflStrength;
          vec2 reflLocalXZ = (vFxWorldPos.xz - uReflOrigin) * uReflInvScale;
          float rimClip = smoothstep(3.16, 2.52, length(reflLocalXZ));
          float vis = clamp(beerFade * rimClip, 0.0, 1.0);
          gl_FragColor.rgb = mix(uReflBaseColor, gl_FragColor.rgb, vis);
        }
        #include <tonemapping_fragment>`
      );
  };

  mat.needsUpdate = true;
}

/**
 * 创建一圈围绕服装水平移动的全息扫描环。
 */
function createScanRingMesh(radius, tubeThickness, colorUniform, opacityScale) {
  const geo = new THREE.RingGeometry(radius - tubeThickness, radius + tubeThickness, 128, 1);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: colorUniform,
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uOpacityScale: { value: opacityScale },
    },
    vertexShader: `
      varying vec2 vLocalXZ;
      void main() {
        vLocalXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uOpacityScale;
      varying vec2 vLocalXZ;

      void main() {
        float r = length(vLocalXZ);
        float edge = 1.0 - abs((r - ${radius.toFixed(3)}) / ${tubeThickness.toFixed(3)});
        edge = smoothstep(0.0, 1.0, clamp(edge, 0.0, 1.0));
        float angle = atan(vLocalXZ.y, vLocalXZ.x);
        float arcA = smoothstep(0.05, 0.92, 0.5 + 0.5 * sin(angle * 2.0 + uTime * 2.6));
        float arcB = smoothstep(0.3, 0.98, 0.5 + 0.5 * sin(angle * 3.0 - uTime * 1.9));
        float dash = 0.28 + 0.52 * arcA + 0.28 * arcB;
        float alpha = pow(edge, 3.0) * dash * uOpacity * uOpacityScale;
        if (alpha < 0.004) discard;
        vec3 col = mix(uColor, vec3(1.0), edge * 0.3);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.visible = false;
  return { mesh, mat, geo };
}

/**
 * 创建完成态时在玻璃地面上扩散的同心波纹。
 */
function createFloorRippleMesh(colorUniform) {
  const geo = new THREE.PlaneGeometry(6.8, 6.8);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: colorUniform,
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vPos;

      void main() {
        float dist = length(vPos);
        float radiusA = 0.35 + uProgress * 2.85;
        float radiusB = 0.15 + uProgress * 2.05;
        float ringA = exp(-pow((dist - radiusA) / 0.14, 2.0));
        float ringB = exp(-pow((dist - radiusB) / 0.08, 2.0)) * 0.55;
        float clip = smoothstep(3.22, 2.95, dist);
        float alpha = (ringA + ringB) * clip * uOpacity;
        if (alpha < 0.004) discard;
        vec3 col = mix(uColor, vec3(1.0), ringA * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.012;
  mesh.renderOrder = 4;
  mesh.visible = false;
  return { mesh, mat, geo };
}

/**
 * 构建编辑中的螺旋上升粒子，以及完成态的庆祝爆裂粒子。
 */
function createParticleSystems(editColorUniform, completeColorUniform) {
  // 1) 编辑中：螺旋上升粒子
  const editCount = 110;
  const editAngles = new Float32Array(editCount);
  const editRadii = new Float32Array(editCount);
  const editHeights = new Float32Array(editCount);
  const editSpeeds = new Float32Array(editCount);
  const editSizes = new Float32Array(editCount);
  const editPos = new Float32Array(editCount * 3);
  const editAlpha = new Float32Array(editCount);

  for (let i = 0; i < editCount; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 28471.1357) % 1;
    const h3 = Math.abs(Math.sin(i * 39.425 + 7.89) * 19532.8412) % 1;
    editAngles[i] = h1 * Math.PI * 2;
    editRadii[i] = 0.56 + h2 * 0.52;
    editHeights[i] = h3;
    editSpeeds[i] = 0.16 + h2 * 0.24;
    editSizes[i] = EDIT_PARTICLE_SIZE;
    editAlpha[i] = 1.0;
  }

  const editGeo = new THREE.BufferGeometry();
  editGeo.setAttribute('position', new THREE.BufferAttribute(editPos, 3));
  editGeo.setAttribute('aSize', new THREE.BufferAttribute(editSizes, 1));
  editGeo.setAttribute('aAlpha', new THREE.BufferAttribute(editAlpha, 1));

  const editMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: editColorUniform,
      uOpacity: { value: 0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (3.6 / max(-mvPosition.z, 0.8));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.2);
        vec3 col = mix(uColor, vec3(1.0), pow(1.0 - d, 4.0) * 0.45);
        gl_FragColor = vec4(col, glow * vAlpha * uOpacity);
      }
    `,
  });

  const editPoints = new THREE.Points(editGeo, editMat);
  editPoints.renderOrder = 6;
  editPoints.visible = false;
  editPoints.frustumCulled = false;

  // 2) 完成态：庆祝爆裂粒子
  const burstCount = 128;
  const burstDir = new Float32Array(burstCount * 3);
  const burstSpeed = new Float32Array(burstCount);
  const burstOrigin = new Float32Array(burstCount * 3);
  const burstSize = new Float32Array(burstCount);
  const burstPos = new Float32Array(burstCount * 3);
  const burstAlpha = new Float32Array(burstCount);

  for (let i = 0; i < burstCount; i++) {
    const h1 = Math.abs(Math.sin(i * 45.123 + 2.11) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 93.417 + 0.77) * 31542.8123) % 1;
    const h3 = Math.abs(Math.sin(i * 17.831 + 5.43) * 27319.4421) % 1;
    const theta = h1 * Math.PI * 2;
    const ySpread = (h2 - 0.45) * 1.3;
    const r0 = 0.28 + h3 * 0.34;
    burstOrigin[i * 3] = Math.cos(theta) * r0;
    burstOrigin[i * 3 + 1] = 0.35 + h2 * 1.55;
    burstOrigin[i * 3 + 2] = Math.sin(theta) * r0 * 0.6;

    burstDir[i * 3] = Math.cos(theta) * (0.85 + h3 * 0.6);
    burstDir[i * 3 + 1] = ySpread * 0.5 + 0.28;
    burstDir[i * 3 + 2] = Math.sin(theta) * (0.85 + h3 * 0.6);
    burstSpeed[i] = 0.65 + h1 * 1.25;
    // 按反馈把爆裂粒子也改成固定小尺寸，不再随机撑出 6.5~18.5 的大小差异
    burstSize[i] = BURST_PARTICLE_SIZE;
    burstAlpha[i] = 1.0;
  }

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('aSize', new THREE.BufferAttribute(burstSize, 1));
  burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(burstAlpha, 1));

  const burstMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: completeColorUniform,
      uOpacity: { value: 0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (3.8 / max(-mvPosition.z, 0.8));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.0);
        vec3 col = mix(uColor, vec3(1.0), pow(1.0 - d, 3.6) * 0.5);
        gl_FragColor = vec4(col, glow * vAlpha * uOpacity);
      }
    `,
  });

  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.renderOrder = 7;
  burstPoints.visible = false;
  burstPoints.frustumCulled = false;

  return {
    editPoints, editGeo, editMat, editAngles, editRadii, editHeights, editSpeeds, editPos, editAlpha, editCount,
    burstPoints, burstGeo, burstMat, burstDir, burstSpeed, burstOrigin, burstPos, burstAlpha, burstCount,
  };
}

/**
 * 创建 AI 编辑中 / 应用完成特效控制器。
 * @param {string} initialHex 编辑中效果的主题色（默认冰蓝色）
 */
export function createGarmentFxController(initialHex = DEFAULT_ACCENT_HEX) {
  const uniforms = {
    uFxTime: { value: 0 },
    uFxEditMix: { value: 0 },
    uFxScanY: { value: 0.5 },
    uFxCompleteProg: { value: 0 },
    uFxCompleteMix: { value: 0 },
    // 完成态"服装轮廓光环"独立包络：扫光衰减后仍能保留一圈柔和的粉紫轮廓光
    uFxCompleteHalo: { value: 0 },
    uFxEditColor: { value: new THREE.Color(initialHex) },
    uFxCompleteColor: { value: _completeBaseColor.clone().lerp(_completeAccentColor, COMPLETE_ACCENT_MIX) },
    // 服装材质着色器用的世界 Y 归一化范围，需要调用方在模型加载/变化后调用 setYRange() 同步
    uFxYMin: { value: RING_Y_MIN },
    uFxYMax: { value: RING_Y_MAX },
  };

  const group = new THREE.Group();
  group.name = 'garment_ai_fx';

  // 按反馈光环仍然太粗：继续调细，主环 0.032 -> 0.018，内环 0.016 -> 0.009
  const scanRingMain = createScanRingMesh(0.84, 0.018, uniforms.uFxEditColor, 0.65);
  const scanRingInner = createScanRingMesh(0.66, 0.009, uniforms.uFxEditColor, 0.4);
  const floorRipple = createFloorRippleMesh(uniforms.uFxCompleteColor);
  const particles = createParticleSystems(uniforms.uFxEditColor, uniforms.uFxCompleteColor);

  group.add(scanRingMain.mesh);
  group.add(scanRingInner.mesh);
  group.add(floorRipple.mesh);
  group.add(particles.editPoints);
  group.add(particles.burstPoints);

  let mode = 'idle';
  let editMix = 0;
  let editTarget = 0;
  let completeElapsed = -1;
  // 按反馈完成特效太快，从 1.48s 拉长到 2.3s，扫光/涟漪/爆裂粒子能看清楚
  const COMPLETE_DURATION = 2.3;
  let liftY = 0;
  let fxClock = 0;
  let currentHex = initialHex;

  function applyAccentColor(hex) {
    currentHex = hex;
    _tmpColor.set(hex);
    uniforms.uFxEditColor.value.copy(_tmpColor);
    uniforms.uFxCompleteColor.value.copy(_completeBaseColor).lerp(_tmpColor, COMPLETE_ACCENT_MIX);
  }

  function setMode(nextMode) {
    if (nextMode === 'editing') {
      mode = 'editing';
      editTarget = 1;
      completeElapsed = -1;
      uniforms.uFxCompleteMix.value = 0;
      uniforms.uFxCompleteHalo.value = 0;
      floorRipple.mesh.visible = false;
      particles.burstPoints.visible = false;
    } else if (nextMode === 'complete') {
      triggerComplete();
    } else {
      editTarget = 0;
      // 如果"应用完成"一次性动画还在播，不要打断它的收尾判定（update() 里会在播完后自己切回 idle）
      if (completeElapsed < 0) {
        mode = 'idle';
      }
    }
  }

  function triggerComplete() {
    mode = 'complete';
    editTarget = 0;
    completeElapsed = 0;
    uniforms.uFxCompleteProg.value = 0;
    uniforms.uFxCompleteMix.value = 1;
    uniforms.uFxCompleteHalo.value = 0;
    floorRipple.mesh.visible = true;
    particles.burstPoints.visible = true;
  }

  return {
    uniforms,
    group,
    patchMaterial(mat) {
      attachGarmentFxShader(mat, uniforms);
    },
    setMode,
    triggerComplete,
    setAccentColor(hex) {
      if (hex && hex !== currentHex) applyAccentColor(hex);
    },
    /**
     * 同步服装材质着色器的世界 Y 归一化范围（通常传服装当前包围盒的 box.min.y / box.max.y）。
     */
    setYRange(min, max) {
      if (typeof min === 'number') uniforms.uFxYMin.value = min;
      if (typeof max === 'number') uniforms.uFxYMax.value = max;
    },
    /**
     * 预热：临时把所有特效网格(扫描环/粒子/地面涟漪)设为可见，配合调用方紧接着跑一次
     * renderer.compile()，让这些着色器在真正触发"应用完成"之前就编译好，避免首次触发时的卡顿。
     * 透明度相关的 uniform 都还是 0，这一帧肉眼看不出任何东西。
     */
    warmupVisibility() {
      scanRingMain.mesh.visible = true;
      scanRingInner.mesh.visible = true;
      floorRipple.mesh.visible = true;
      particles.editPoints.visible = true;
      particles.burstPoints.visible = true;
    },
    /**
     * 配合 warmupVisibility 使用：编译完立刻把这几个网格重新隐藏回真实的空闲状态，
     * 避免每帧都对着几个不透明度为 0 的网格发无意义的 draw call。
     */
    endWarmup() {
      scanRingMain.mesh.visible = false;
      scanRingInner.mesh.visible = false;
      floorRipple.mesh.visible = false;
      particles.editPoints.visible = false;
      particles.burstPoints.visible = false;
    },
    update(dt, _nowSec) {
      fxClock += dt;
      uniforms.uFxTime.value = fxClock;

      editMix = THREE.MathUtils.damp(editMix, editTarget, editTarget > editMix ? 6.5 : 5.2, dt);
      if (editMix < 0.002 && editTarget === 0) editMix = 0;
      uniforms.uFxEditMix.value = editMix;

      const scanWave = 0.5 - 0.5 * Math.cos(fxClock * 2.15);
      uniforms.uFxScanY.value = scanWave;

      const showEditing = editMix > 0.005;
      scanRingMain.mesh.visible = showEditing;
      scanRingInner.mesh.visible = showEditing;
      particles.editPoints.visible = showEditing;

      if (showEditing) {
        const ringY = RING_Y_MIN + scanWave * (RING_Y_MAX - RING_Y_MIN);
        scanRingMain.mesh.position.y = ringY;
        scanRingMain.mat.uniforms.uTime.value = fxClock;
        scanRingMain.mat.uniforms.uOpacity.value = editMix;

        const secondaryWave = 0.5 - 0.5 * Math.cos(fxClock * 2.15 + 0.65);
        scanRingInner.mesh.position.y = RING_Y_MIN + secondaryWave * (RING_Y_MAX - RING_Y_MIN);
        scanRingInner.mat.uniforms.uTime.value = -fxClock * 1.15;
        scanRingInner.mat.uniforms.uOpacity.value = editMix;

        const posAttr = particles.editGeo.attributes.position;
        const alphaAttr = particles.editGeo.attributes.aAlpha;
        for (let i = 0; i < particles.editCount; i++) {
          const p = (particles.editHeights[i] + fxClock * particles.editSpeeds[i]) % 1;
          const ang = particles.editAngles[i] + fxClock * (0.45 + particles.editSpeeds[i] * 0.8);
          const rad = particles.editRadii[i] * (0.94 + 0.08 * Math.sin(p * Math.PI));
          const y = RING_Y_MIN + p * (RING_Y_MAX - RING_Y_MIN + 0.14);
          particles.editPos[i * 3] = Math.cos(ang) * rad;
          particles.editPos[i * 3 + 1] = y;
          particles.editPos[i * 3 + 2] = Math.sin(ang) * rad * 0.72;
          const edgeFade = Math.sin(p * Math.PI);
          const scanProximity = Math.exp(-Math.pow((p - scanWave) / 0.18, 2));
          particles.editAlpha[i] = edgeFade * (0.38 + 0.62 * scanProximity);
        }
        posAttr.needsUpdate = true;
        alphaAttr.needsUpdate = true;
        particles.editMat.uniforms.uOpacity.value = editMix * 0.92;
      }

      let completedJustNow = false;
      let scale = 1.0;
      let completeActive = false;

      if (completeElapsed >= 0) {
        completeElapsed += dt;
        const t = Math.min(completeElapsed / COMPLETE_DURATION, 1);
        completeActive = t < 1;

        const sweepT = Math.min(t / 0.78, 1);
        const easedSweep = 1 - Math.pow(1 - sweepT, 2.4);
        uniforms.uFxCompleteProg.value = easedSweep;

        const attack = Math.min(t / 0.07, 1);
        const decay = Math.pow(1 - t, 1.85);
        const env = attack * decay;
        uniforms.uFxCompleteMix.value = env;

        // 轮廓光环包络：起手随扫光快速点亮 -> 全程柔和维持（扫到中段有一次提亮）
        // -> 扫光落到下摆后留一段通透余晖再收掉，避免像以前那样没扫到底就暗没了
        const haloAttack = Math.min(t / 0.055, 1);
        const haloSustain = 1 - THREE.MathUtils.smoothstep(t, 0.52, 1.0);
        const haloPulse =
          0.35 * Math.exp(-Math.pow((t - 0.12) / 0.10, 2)) +
          0.28 * Math.exp(-Math.pow((t - 0.70) / 0.15, 2));
        uniforms.uFxCompleteHalo.value = haloAttack * (haloSustain * 0.72 + haloPulse);

        const rippleT = Math.min(t / 0.92, 1);
        const easedRipple = 1 - Math.pow(1 - rippleT, 2.8);
        floorRipple.mat.uniforms.uProgress.value = easedRipple;
        floorRipple.mat.uniforms.uOpacity.value =
          Math.sin(Math.min(rippleT, 1) * Math.PI * 0.5) * Math.pow(1 - rippleT, 1.65) * 0.85;
        floorRipple.mesh.visible = rippleT < 1;

        const bPosAttr = particles.burstGeo.attributes.position;
        const bAlphaAttr = particles.burstGeo.attributes.aAlpha;
        const easedBurst = 1 - Math.pow(1 - t, 2.6);
        for (let i = 0; i < particles.burstCount; i++) {
          const dist = easedBurst * particles.burstSpeed[i];
          particles.burstPos[i * 3] = particles.burstOrigin[i * 3] + particles.burstDir[i * 3] * dist;
          particles.burstPos[i * 3 + 1] =
            particles.burstOrigin[i * 3 + 1] + particles.burstDir[i * 3 + 1] * dist - t * t * 0.22;
          particles.burstPos[i * 3 + 2] = particles.burstOrigin[i * 3 + 2] + particles.burstDir[i * 3 + 2] * dist;
          particles.burstAlpha[i] = Math.pow(1 - t, 1.35);
        }
        bPosAttr.needsUpdate = true;
        bAlphaAttr.needsUpdate = true;
        particles.burstMat.uniforms.uOpacity.value = Math.min(t / 0.08, 1) * 0.95;
        particles.burstPoints.visible = t < 1;

        const pulse = Math.sin(Math.min(t / 0.55, 1) * Math.PI) * Math.pow(1 - Math.min(t / 0.55, 1), 1.4);
        scale = 1.0 + pulse * 0.032;

        if (t >= 1) {
          completeElapsed = -1;
          uniforms.uFxCompleteMix.value = 0;
          uniforms.uFxCompleteHalo.value = 0;
          floorRipple.mesh.visible = false;
          particles.burstPoints.visible = false;
          if (mode === 'complete') {
            mode = 'idle';
            completedJustNow = true;
          }
        }
      }

      const targetLift = editMix * (0.028 + 0.012 * Math.sin(fxClock * 2.8));
      liftY = THREE.MathUtils.damp(liftY, targetLift, 6.0, dt);
      if (Math.abs(liftY) < 0.0005 && editTarget === 0) liftY = 0;

      const active = showEditing || editTarget > 0 || completeActive || Math.abs(liftY) > 0.0005;
      return { active, liftY, scale, mode, completedJustNow };
    },
    dispose() {
      scanRingMain.geo.dispose();
      scanRingMain.mat.dispose();
      scanRingInner.geo.dispose();
      scanRingInner.mat.dispose();
      floorRipple.geo.dispose();
      floorRipple.mat.dispose();
      particles.editGeo.dispose();
      particles.editMat.dispose();
      particles.burstGeo.dispose();
      particles.burstMat.dispose();
    },
  };
}

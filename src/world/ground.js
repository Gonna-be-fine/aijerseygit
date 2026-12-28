import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  resolveStudioPalette,
  resolveStudioPresetFromBackground,
  createCycloramaTexture,
  createStudioFloorMaps,
  createSubFloorTexture,
  createGlassOverlayTexture,
  createSmokedGlassBaseTexture,
  createContactShadowTexture,
} from './studio/textures.js';
import { createGarmentFxController, resolveEffectAccentHex } from './studio/garmentEffects.js';

/**
 * 影棚背景与地面（1:1 移植自 texiao/src/three/studioScene.ts）
 * 包含：360° 渐变环形背景墙、镜面玻璃舞台地面、缎面/哑光地面、接触阴影、地面倒影、
 * PMREM 影棚环境反射以及 texiao 同款影棚灯光/预设。
 * 仅移植背景与地面，不迁移 texiao 的球衣、控件与特效逻辑。
 */

// texiao 中用于标定舞台比例的标准球衣高度（模型归一化高度）与下摆离地偏移
const STUDIO_REFERENCE_HEIGHT = 2.08;
const STUDIO_HEM_OFFSET = 0.055;

const STUDIO_FLOOR_RADIUS = 3.18;
const STUDIO_CYCLORAMA_RADIUS = 4.2;
const STUDIO_APRON_OUTER_RADIUS = 4.28;

/**
 * texiao 同款软件渲染探测：软件 WebGL 下关闭抗锯齿、阴影与 RectAreaLight 以保证性能与画面一致。
 */
function detectSoftwareGl() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch (e) {
    return true;
  }
}

/**
 * Generates a high-contrast architectural studio lightbox environment scene for PMREM reflections
 * so the tempered glass floor, beveled rim edge, and stage accents catch crisp softbox strips.
 */
function buildStudioEnvScene() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#1c1f23');

  const panelMat = (color, intensity) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });

  // Overhead main rectangular softbox diffuser
  const topBox = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), panelMat(0xffffff, 2.4));
  topBox.position.set(0, 9.5, 1.5);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Broad diffused fill panel (avoids harsh double white bar reflections across the glass floor)
  const backFill = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), panelMat(0xdce6f2, 0.9));
  backFill.position.set(0, 6.8, -6.5);
  backFill.lookAt(0, 0.5, 0);
  envScene.add(backFill);

  // Cool left rim softbox
  const leftBox = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 10), panelMat(0xcde2ff, 2.2));
  leftBox.position.set(-10.5, 3.8, -1.5);
  leftBox.lookAt(0, 1.0, 0);
  envScene.add(leftBox);

  // Soft horizon ring light band
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12, 1.4, 32, 1, true),
    panelMat(0xaeb6bf, 0.85)
  );
  ring.position.y = 0.8;
  envScene.add(ring);

  // Subtle floor bounce disc
  const bounce = new THREE.Mesh(new THREE.CircleGeometry(12, 32), panelMat(0x454b52, 0.55));
  bounce.position.y = -4;
  bounce.rotation.x = -Math.PI / 2;
  envScene.add(bounce);

  return envScene;
}

/**
 * Builds seamless 360° studio cyclorama cove + vertical wall starting at r=4.2
 * so the separate planar reflective glass stage sits inside cleanly with zero seam.
 */
function buildCycloramaGeometry() {
  const pts = [];
  pts.push(new THREE.Vector2(4.2, -0.075));
  const coveR = 2.8;
  const coveSteps = 18;
  for (let i = 1; i <= coveSteps; i++) {
    const a = (i / coveSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(4.2 + Math.sin(a) * coveR, -0.075 + (1 - Math.cos(a)) * coveR));
  }
  pts.push(new THREE.Vector2(7.0, 7.5));
  pts.push(new THREE.Vector2(7.0, 13.5));

  const geo = new THREE.LatheGeometry(pts, 72);
  const idx = geo.index;
  for (let i = 0; i < idx.count; i += 3) {
    const tmp = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, tmp);
  }
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + 0.075;
    let t;
    if (y <= 0.01) {
      t = 0.16;
    } else if (y < 2.8) {
      t = 0.16 + (y / 2.8) * 0.14;
    } else {
      t = 0.30 + THREE.MathUtils.clamp((y - 2.8) / 10.7, 0, 1) * 0.70;
    }
    uv.setY(i, t);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * texiao 影棚灯光组：半球光 + 主光/补光/轮廓光/反弹光 + 两盏柔光箱。
 * 舞台场景与服装主场景各建一套，保证两者在同一机位下受光完全一致。
 */
function createStudioLightRig(isSoftwareGl, { castShadow = false } = {}) {
  const hemiLight = new THREE.HemisphereLight(0xdce3ec, 0x5c6064, 0.95);

  const rigGroup = new THREE.Group();
  rigGroup.name = 'studioLightRig';

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.45);
  keyLight.position.set(2.8, 4.4, 3.6);
  keyLight.castShadow = castShadow && !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 2.8;
  keyLight.shadow.camera.bottom = -1.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  rigGroup.add(keyLight);
  rigGroup.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight(0xcddcf0, 1.15);
  fillLight.position.set(-3.4, 2.6, 2.1);
  rigGroup.add(fillLight);
  rigGroup.add(fillLight.target);

  const rimLight = new THREE.DirectionalLight(0xf1f5f9, 1.95);
  rimLight.position.set(-1.4, 3.1, -3.5);
  rigGroup.add(rimLight);
  rigGroup.add(rimLight.target);

  const bounceLight = new THREE.PointLight(0xe4e8ec, 2.2, 8, 2);
  bounceLight.position.set(0.4, 0.25, 1.45);
  rigGroup.add(bounceLight);

  const softboxes = [];
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const frontSoftbox = new THREE.RectAreaLight(0xffffff, 3.2, 3.2, 2.8);
    frontSoftbox.position.set(1.8, 2.4, 3.4);
    frontSoftbox.userData.lookTarget = new THREE.Vector3(0, 0.9, 0);
    rigGroup.add(frontSoftbox);

    const sideStrip = new THREE.RectAreaLight(0xdce6f2, 3.8, 0.9, 3.6);
    sideStrip.position.set(-2.6, 1.8, -0.8);
    sideStrip.userData.lookTarget = new THREE.Vector3(0, 1.1, 0);
    rigGroup.add(sideStrip);

    softboxes.push(frontSoftbox, sideStrip);
  }

  return { hemiLight, rigGroup, keyLight, fillLight, rimLight, bounceLight, softboxes };
}

export const setGroundColor = (target, color) => {
  if (!color) {
    target.setRGB(0.117647, 0.117647, 0.117647);
    return target;
  }

  if (typeof color === 'string') {
    const hex = color.trim();
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
    if (match) {
      const value = match[1].length === 3
        ? match[1].split('').map((v) => v + v).join('')
        : match[1];
      target.setRGB(
        parseInt(value.slice(0, 2), 16) / 255,
        parseInt(value.slice(2, 4), 16) / 255,
        parseInt(value.slice(4, 6), 16) / 255
      );
      return target;
    }
  }

  if (typeof color === 'object' && 'r' in color && 'g' in color && 'b' in color) {
    target.setRGB(color.r, color.g, color.b);
    return target;
  }

  target.set(color);
  return target;
};

export class Ground {
  constructor(world, options = {}) {
    this.world = world;
    this.options = {
      floorType: 'glass',
      ...options,
    };
    this.floorType = this.options.floorType || 'glass';
    this.elapsedTime = 0;

    this.scale = 0.34;
    this.floorY = 0;
    this.center = new THREE.Vector3();

    this.targetColor = setGroundColor(new THREE.Color(), world.options.backgroundColor || '#1e1e1e');
    this.currentColor = this.targetColor.clone();

    const initialHex =
      typeof world.options.backgroundColor === 'string'
        ? world.options.backgroundColor
        : `#${this.targetColor.getHexString()}`;
    this.preset = resolveStudioPresetFromBackground(initialHex);
    this.palette = resolveStudioPalette(initialHex, this.preset, true);
    this.toneMappingExposure = 1.12;

    this.reflectionSource = null;
    this.reflectionPairs = [];
    this._invStageMatrix = new THREE.Matrix4();
    this._localMatrix = new THREE.Matrix4();
    this._shadowMaterials = new Map();
    this._softboxTargets = [];

    this.init();
  }

  init() {
    const world = this.world;
    const renderer = world.renderer;
    this.stageScene = world.stageScene || world.scene;
    const scene = this.stageScene;
    const mainScene = world.scene || scene;
    this.mainScene = mainScene;
    this.useGarmentStudioRig = mainScene !== scene;
    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 1;
    this.isSoftwareGl = detectSoftwareGl();

    if (renderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.group = new THREE.Group();
    this.group.name = 'studioGround';

    this.stageGroup = new THREE.Group();
    this.stageGroup.name = 'studioStage';
    this.stageGroup.scale.setScalar(this.scale);
    this.group.add(this.stageGroup);

    // 分层渲染用：base（背景墙/底板/玻璃沿）/ overlay（半透明地面与接触阴影）
    // 倒影在主场景（服装通道）中渲染，overlay 再叠加在地面之上，保证倒影与服装明暗一致。
    this.baseGroup = new THREE.Group();
    this.baseGroup.name = 'studioStageBase';
    this.stageGroup.add(this.baseGroup);
    this.overlayGroup = new THREE.Group();
    this.overlayGroup.name = 'studioStageOverlay';
    this.stageGroup.add(this.overlayGroup);
    // AI 设计"进行中/已应用"三维特效（1:1 移植自 texiao garmentEffects）：
    // 挂在 overlayGroup 下，自动继承 stageGroup 按服装高度算出来的缩放与定位，不用额外换算。
    this.garmentFx = createGarmentFxController();
    this.overlayGroup.add(this.garmentFx.group);
    this._modelBaseScale = null;
    // 预热编译：扫描环/粒子/地面涟漪这几个着色器平时都是 visible=false，WebGL 真正编译它们的
    // 时机是"第一次被设为可见并渲染"——如果这个时机恰好是用户第一次触发"应用完成"，
    // 就会卡一下。这里提前把它们设为可见（透明度 uniform 还是 0，肉眼看不出来）并跑一次
    // renderer.compile()，把编译开销提前到初始化阶段，而不是用户第一次触发的时候。
    if (renderer) {
      this.garmentFx.warmupVisibility();
      renderer.compile(this.stageScene, world.camera);
      this.garmentFx.endWarmup();
    }

    // ---------------- PMREM Studio Environment (texiao scene.environment parity) ----------------
    if (renderer) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envScene = buildStudioEnvScene();
      // 柔化环境反射：提高 PMREM 模糊参数（比上一版略微调回去一点，避免太雾面）
      this.envTex = pmremGenerator.fromScene(envScene, 0.035).texture;
      pmremGenerator.dispose();
      envScene.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      scene.environment = this.envTex;
      scene.environmentIntensity = 0.95;
      if (this.useGarmentStudioRig) {
        mainScene.environment = this.envTex;
        mainScene.environmentIntensity = 0.95;
      }
    } else {
      this.envTex = null;
    }

    // ---------------- 360° Studio Cyclorama Backdrop ----------------
    this.cycloramaTex = createCycloramaTexture(this.palette);
    this.cycloramaGeo = buildCycloramaGeometry();
    this.cycloramaMat = new THREE.MeshBasicMaterial({
      map: this.cycloramaTex,
      side: THREE.FrontSide,
      fog: false,
    });
    this.cycloramaMesh = new THREE.Mesh(this.cycloramaGeo, this.cycloramaMat);
    this.cycloramaMesh.renderOrder = -5;
    this.baseGroup.add(this.cycloramaMesh);

    // Outer studio floor apron surrounding the thick tempered glass stage slab (y = -0.075)
    this.outerApronGeo = new THREE.RingGeometry(3.15, STUDIO_APRON_OUTER_RADIUS, 96);
    this.outerApronGeo.rotateX(-Math.PI / 2);
    this.outerApronMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.palette.floorEdge),
      fog: false,
    });
    this.outerApronMesh = new THREE.Mesh(this.outerApronGeo, this.outerApronMat);
    this.outerApronMesh.position.y = -0.074;
    this.outerApronMesh.renderOrder = -4;
    this.baseGroup.add(this.outerApronMesh);

    // Seamless sub-floor backing disc (depthWrite: false so mirrored garment renders cleanly over it)
    this.subFloorTex = createSubFloorTexture(this.palette);
    this.smokedBaseTex = createSmokedGlassBaseTexture(this.palette);
    this.subFloorGeo = new THREE.CircleGeometry(STUDIO_FLOOR_RADIUS, 96);
    this.subFloorGeo.rotateX(-Math.PI / 2);
    this.subFloorMat = new THREE.MeshBasicMaterial({
      map: this.floorType === 'glass' ? this.smokedBaseTex : this.subFloorTex,
      depthWrite: false,
      fog: false,
    });
    this.subFloorMesh = new THREE.Mesh(this.subFloorGeo, this.subFloorMat);
    this.subFloorMesh.position.y = -0.002;
    this.subFloorMesh.renderOrder = -3;
    this.baseGroup.add(this.subFloorMesh);

    // Full-floor extension ring when switching to seamless Satin or Matte studio modes
    this.fullSubFloorGeo = new THREE.CircleGeometry(4.26, 96);
    this.fullSubFloorGeo.rotateX(-Math.PI / 2);
    this.fullSubFloorMat = new THREE.MeshBasicMaterial({
      map: this.subFloorTex,
      depthWrite: false,
      fog: false,
    });
    this.fullSubFloorMesh = new THREE.Mesh(this.fullSubFloorGeo, this.fullSubFloorMat);
    this.fullSubFloorMesh.position.y = -0.003;
    this.fullSubFloorMesh.renderOrder = -4;
    this.fullSubFloorMesh.visible = this.floorType !== 'glass';
    this.baseGroup.add(this.fullSubFloorMesh);

    // Main optical glass / satin micro-cement / matte studio top surface
    this.floorMaps = createStudioFloorMaps(maxAniso);
    this.floorGeo = new THREE.CircleGeometry(STUDIO_FLOOR_RADIUS, 96);
    this.floorGeo.rotateX(-Math.PI / 2);
    // 柔化地面反射：roughness/clearcoatRoughness 调高、envMapIntensity 调低，减少镜面感
    this.floorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.palette.glassTint),
      normalMap: this.floorMaps.normalMap,
      normalScale: new THREE.Vector2(0.05, 0.05),
      roughness: 0.04,
      metalness: 0.14,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      envMapIntensity: 1.6,
    });
    this.floorMesh = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floorMesh.position.y = 0.001;
    this.floorMesh.receiveShadow = true;
    this.floorMesh.renderOrder = 0;
    this.overlayGroup.add(this.floorMesh);

    // Dedicated satin/matte seamless floor disc (r=4.26) shown only in satin/matte modes
    this.seamlessFloorGeo = new THREE.CircleGeometry(4.26, 96);
    this.seamlessFloorGeo.rotateX(-Math.PI / 2);
    this.seamlessFloorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.palette.floorCenter),
      map: this.floorMaps.colorMap,
      normalMap: this.floorMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.floorMaps.roughnessMap,
      roughness: 0.65,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
      alphaMap: this.floorMaps.alphaMap,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      envMapIntensity: 0.9,
    });
    this.seamlessFloorMesh = new THREE.Mesh(this.seamlessFloorGeo, this.seamlessFloorMat);
    this.seamlessFloorMesh.position.y = 0.001;
    this.seamlessFloorMesh.receiveShadow = true;
    this.seamlessFloorMesh.renderOrder = 0;
    this.seamlessFloorMesh.visible = this.floorType !== 'glass';
    this.overlayGroup.add(this.seamlessFloorMesh);

    // Optical plate-glass specular overlay (subtle panel seams + edge highlight)
    this.glassOverlayTex = createGlassOverlayTexture(maxAniso);
    this.glassOverlayGeo = new THREE.CircleGeometry(STUDIO_FLOOR_RADIUS, 96);
    this.glassOverlayGeo.rotateX(-Math.PI / 2);
    // 减弱玻璃面高光叠加层的强度
    this.glassOverlayMat = new THREE.MeshBasicMaterial({
      map: this.glassOverlayTex,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glassOverlayMesh = new THREE.Mesh(this.glassOverlayGeo, this.glassOverlayMat);
    this.glassOverlayMesh.position.y = 0.0025;
    this.glassOverlayMesh.renderOrder = 1;
    this.overlayGroup.add(this.glassOverlayMesh);

    // Thick beveled tempered glass stage rim
    this.glassEdgeGeo = new THREE.CylinderGeometry(STUDIO_FLOOR_RADIUS, 3.20, 0.075, 96, 1, true);
    // 降低玻璃边缘的自发光强度，边沿不再那么刺眼
    this.glassEdgeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.palette.glassEdge),
      emissive: new THREE.Color(this.palette.glassEdge),
      emissiveIntensity: 0.18,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.glassEdgeMesh = new THREE.Mesh(this.glassEdgeGeo, this.glassEdgeMat);
    this.glassEdgeMesh.position.y = -0.0375;
    this.glassEdgeMesh.renderOrder = 0;
    this.baseGroup.add(this.glassEdgeMesh);

    // Chamfered top glass bevel lip ring catching crisp studio specular highlights
    this.glassBevelGeo = new THREE.TorusGeometry(STUDIO_FLOOR_RADIUS, 0.011, 16, 128);
    this.glassBevelGeo.rotateX(Math.PI / 2);
    // 降低玻璃倒角高光的自发光强度
    this.glassBevelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.palette.glassEdge),
      emissive: new THREE.Color(this.palette.glassEdge),
      emissiveIntensity: 0.32,
      roughness: 0.05,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
    });
    this.glassBevelMesh = new THREE.Mesh(this.glassBevelGeo, this.glassBevelMat);
    this.glassBevelMesh.position.y = 0.001;
    this.glassBevelMesh.renderOrder = 1;
    this.baseGroup.add(this.glassBevelMesh);

    // Shadow-receiving transparent surface directly atop the glass stage
    this.shadowFloorGeo = new THREE.CircleGeometry(3.16, 72);
    this.shadowFloorGeo.rotateX(-Math.PI / 2);
    this.shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.20 });
    this.shadowFloorMesh = new THREE.Mesh(this.shadowFloorGeo, this.shadowFloorMat);
    this.shadowFloorMesh.position.y = 0.003;
    this.shadowFloorMesh.receiveShadow = true;
    this.shadowFloorMesh.renderOrder = 1;
    this.overlayGroup.add(this.shadowFloorMesh);

    // Soft grounded contact shadow ellipse right underneath the garment hem
    this.contactTex = createContactShadowTexture();
    this.contactGeo = new THREE.PlaneGeometry(1.78, 1.05);
    this.contactGeo.rotateX(-Math.PI / 2);
    this.contactMat = new THREE.MeshBasicMaterial({
      map: this.contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.contactMesh = new THREE.Mesh(this.contactGeo, this.contactMat);
    this.contactMesh.position.set(0.02, 0.004, 0.01);
    this.contactMesh.renderOrder = 1;
    this.overlayGroup.add(this.contactMesh);

    // Invisible shadow-caster proxies so the stage receives the garment's real cast shadow (texiao parity)
    this.shadowProxyGroup = new THREE.Group();
    this.shadowProxyGroup.name = 'studio_shadow_casters';
    this.stageGroup.add(this.shadowProxyGroup);

    // Live mirrored reflection of the current garment on the glass stage (mirrored around y=0.01 like texiao).
    // 倒影挂在服装主场景根节点下，使用与服装相同的灯光/色调映射渲染，再由地面 overlay 叠加玻璃质感。
    this.reflectionGroup = new THREE.Group();
    this.reflectionGroup.name = 'jersey_floor_reflection';
    this.reflectionGroup.matrixAutoUpdate = false;
    this._mirrorLocal = new THREE.Matrix4()
      .makeTranslation(0, 0.01, 0)
      .multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    mainScene.add(this.reflectionGroup);

    scene.add(this.group);
    this.updateReflectionTransform();

    // ---------------- Studio Lighting Rig (texiao parity) ----------------
    this.lightRigs = [];
    const stageRig = createStudioLightRig(this.isSoftwareGl, { castShadow: true });
    this.hemiLight = stageRig.hemiLight;
    this.rigGroup = stageRig.rigGroup;
    this.keyLight = stageRig.keyLight;
    this.fillLight = stageRig.fillLight;
    this.rimLight = stageRig.rimLight;
    this.bounceLight = stageRig.bounceLight;
    this.softboxes = stageRig.softboxes;
    scene.add(this.hemiLight);
    scene.add(this.rigGroup);
    this.lightRigs.push(stageRig);

    // 服装主场景使用同一套 texiao 灯光，解决此前服装沿用旧灯光 + NoToneMapping 导致的色调偏暗/偏饱和
    // 临时按用户反馈关闭（感觉过曝），服装先改回只用旧版灯光；如需恢复，把下面条件改回 this.useGarmentStudioRig
    this.garmentRig = null;
    if (false && this.useGarmentStudioRig) {
      const garmentRig = createStudioLightRig(this.isSoftwareGl, { castShadow: false });
      garmentRig.rigGroup.name = 'garmentStudioLightRig';
      mainScene.add(garmentRig.hemiLight);
      mainScene.add(garmentRig.rigGroup);
      this.garmentRig = garmentRig;
      this.lightRigs.push(garmentRig);
    }

    this.applyStudioPreset(this.preset, this.palette);
    this.applyFloorType(this.floorType);
    this.aimSoftboxes();
    this.resize();
  }

  /**
   * 将柔光箱朝向舞台局部坐标目标点（随舞台缩放/位移同步）
   */
  aimSoftboxes() {
    if (!this.lightRigs || this.lightRigs.length === 0) return;
    for (const rig of this.lightRigs) {
      if (!rig.softboxes || rig.softboxes.length === 0 || !rig.rigGroup) continue;
      rig.rigGroup.updateMatrixWorld(true);
      for (const box of rig.softboxes) {
        const localTarget = box.userData.lookTarget;
        if (!localTarget) continue;
        const worldTarget = rig.rigGroup.localToWorld(localTarget.clone());
        box.lookAt(worldTarget);
      }
    }
  }

  /**
   * 让影棚舞台自动贴合当前模型：
   * 与 texiao 一致，模型下摆位于舞台局部 y=0.055，地面在 y=0，按模型高度缩放整个舞台与灯光。
   */
  fitToModel(modelGroup) {
    if (!modelGroup) return;
    modelGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelGroup);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const height = Math.max(size.y, 0.01);
    const scale = height / STUDIO_REFERENCE_HEIGHT;

    // 同步 AI 特效着色器的世界 Y 归一化范围：服装材质上的扫描/完成扫光效果按这件服装
    // 实际的包围盒上下沿铺满，而不是 texiao 写死的参考模型高度。
    this.garmentFx?.setYRange(box.min.y, box.max.y);
    if (!this._modelBaseScale) {
      this._modelBaseScale = modelGroup.scale.clone();
    }

    this.scale = scale;
    this.floorY = box.min.y - STUDIO_HEM_OFFSET * scale;
    this.center.copy(center);

    this.stageGroup.scale.setScalar(scale);
    this.stageGroup.position.set(center.x, this.floorY, center.z);
    this.stageGroup.updateMatrixWorld(true);
    this.updateReflectionTransform();

    if (this.lightRigs && this.lightRigs.length > 0) {
      for (const rig of this.lightRigs) {
        if (!rig.rigGroup) continue;
        rig.rigGroup.scale.setScalar(scale);
        rig.rigGroup.position.set(center.x, this.floorY, center.z);
        rig.rigGroup.updateMatrixWorld(true);

        if (rig.keyLight?.shadow?.camera) {
          const cam = rig.keyLight.shadow.camera;
          cam.left = -2.6 * scale;
          cam.right = 2.6 * scale;
          cam.top = 2.8 * scale;
          cam.bottom = -1.2 * scale;
          cam.near = 0.5 * scale;
          cam.far = 16 * scale;
          cam.updateProjectionMatrix();
          rig.keyLight.shadow.normalBias = 0.025 * scale;
        }
      }
      this.aimSoftboxes();
    }

    // texiao 中接触阴影固定尺寸（随舞台缩放），不随模型包围盒拉伸
    this.contactMesh.scale.set(1, 1, 1);

    if (this.stageScene?.fog) {
      this.stageScene.fog.near = 10 * scale;
      this.stageScene.fog.far = 26 * scale;
    }
    if (this.mainScene?.fog) {
      this.mainScene.fog.near = 10 * scale;
      this.mainScene.fog.far = 26 * scale;
    }

    // Refresh floor reflection clones and shadow casters from the loaded garment meshes
    this.setReflectionSource(modelGroup);
  }

  /**
   * 让倒影组的世界矩阵与舞台镜像面保持一致（等价于 texiao 在舞台原点上方 y=0.01 处的镜像）。
   */
  updateReflectionTransform() {
    if (!this.reflectionGroup || !this.stageGroup) return;
    this.stageGroup.updateMatrixWorld(true);
    this.reflectionGroup.matrix
      .copy(this.stageGroup.matrixWorld)
      .multiply(this._mirrorLocal);
    this.reflectionGroup.matrixWorldNeedsUpdate = true;
  }

  /**
   * 分层渲染开关：base = 背景墙/底台/玻璃沿；overlay = 半透明地面与接触阴影。
   */
  setRenderLayer(layer = 'all') {
    const showBase = layer === 'all' || layer === 'base';
    const showOverlay = layer === 'all' || layer === 'overlay';
    if (this.baseGroup) this.baseGroup.visible = showBase;
    if (this.overlayGroup) this.overlayGroup.visible = showOverlay;
  }

  getEffectiveLocalMatrix(src, target) {
    this.stageGroup.updateMatrixWorld(true);
    this._invStageMatrix.copy(this.stageGroup.matrixWorld).invert();
    return target.multiplyMatrices(this._invStageMatrix, src.matrixWorld);
  }

  setReflectionSource(source) {
    this.reflectionSource = source;
    this.reflectionGroup.clear();
    this.shadowProxyGroup.clear();
    this.reflectionPairs = [];
    if (!source) return;

    source.updateMatrixWorld(true);
    this.stageGroup.updateMatrixWorld(true);
    this._invStageMatrix.copy(this.stageGroup.matrixWorld).invert();

    source.traverse((obj) => {
      if (!obj.isMesh) return;
      const clone = new THREE.Mesh(obj.geometry, obj.material);
      clone.castShadow = false;
      clone.receiveShadow = false;
      clone.frustumCulled = obj.frustumCulled;
      clone.renderOrder = -2;

      const local = this._localMatrix.multiplyMatrices(this._invStageMatrix, obj.matrixWorld);
      local.decompose(clone.position, clone.quaternion, clone.scale);
      clone.visible = obj.visible;

      this.reflectionGroup.add(clone);

      let shadowProxy = null;
      if (!this.isSoftwareGl && obj.material) {
        const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        let proxyMat = this._shadowMaterials.get(srcMat.uuid);
        if (!proxyMat) {
          proxyMat = new THREE.MeshBasicMaterial({
            colorWrite: false,
            depthWrite: false,
            depthTest: false,
            side: srcMat.side ?? THREE.FrontSide,
          });
          this._shadowMaterials.set(srcMat.uuid, proxyMat);
        }
        shadowProxy = new THREE.Mesh(obj.geometry, proxyMat);
        shadowProxy.castShadow = true;
        shadowProxy.receiveShadow = false;
        shadowProxy.frustumCulled = obj.frustumCulled;
        shadowProxy.position.copy(clone.position);
        shadowProxy.quaternion.copy(clone.quaternion);
        shadowProxy.scale.copy(clone.scale);
        shadowProxy.visible = clone.visible;
        this.shadowProxyGroup.add(shadowProxy);
      }

      this.reflectionPairs.push({ src: obj, clone, shadowProxy });
    });
  }

  isSourceVisible(src) {
    let node = src;
    const root = this.reflectionSource;
    while (node) {
      if (!node.visible) return false;
      if (node === root) break;
      node = node.parent;
    }
    return true;
  }

  syncReflection() {
    if (!this.reflectionSource || this.reflectionPairs.length === 0) return;
    this.reflectionSource.updateMatrixWorld(true);
    this.stageGroup.updateMatrixWorld(true);
    this.updateReflectionTransform();
    this._invStageMatrix.copy(this.stageGroup.matrixWorld).invert();

    for (let i = 0; i < this.reflectionPairs.length; i++) {
      const { src, clone, shadowProxy } = this.reflectionPairs[i];
      const visible = this.isSourceVisible(src);
      clone.visible = visible;
      if (clone.material !== src.material) {
        clone.material = src.material;
      }
      const local = this._localMatrix.multiplyMatrices(this._invStageMatrix, src.matrixWorld);
      local.decompose(clone.position, clone.quaternion, clone.scale);
      if (shadowProxy) {
        shadowProxy.visible = visible;
        shadowProxy.position.copy(clone.position);
        shadowProxy.quaternion.copy(clone.quaternion);
        shadowProxy.scale.copy(clone.scale);
      }
    }
  }

  applyFloorType(floorType) {
    if (!this.floorMat) return;
    this.floorType = floorType;
    const isGlass = floorType === 'glass';
    const isSatin = floorType === 'satin';
    const palette = this.palette;

    this.reflectionGroup.visible = floorType !== 'matte';
    this.glassEdgeMesh.visible = isGlass;
    this.glassBevelMesh.visible = isGlass;
    this.glassOverlayMesh.visible = isGlass;
    this.floorMesh.visible = isGlass;
    this.outerApronMesh.visible = isGlass;
    this.fullSubFloorMesh.visible = !isGlass;
    this.seamlessFloorMesh.visible = !isGlass;

    this.subFloorMat.map = isGlass ? this.smokedBaseTex : this.subFloorTex;
    this.subFloorMat.needsUpdate = true;

    if (isGlass) {
      this.floorMat.color.set(palette.glassTint);
      this.floorMat.opacity = 0.24;
      this.floorMat.roughness = 0.04;
      this.floorMat.clearcoat = 1.0;
      this.floorMat.clearcoatRoughness = 0.03;
      this.floorMat.envMapIntensity = 1.6;
      this.contactMat.opacity = 0.62;
      this.shadowFloorMat.opacity = 0.18;
      // 减弱玻璃边缘/高光叠加层，整体更柔和
      this.glassOverlayMat.opacity = palette.isLightBackdrop ? 0.42 : 0.6;
      this.glassEdgeMat.color.set(palette.glassEdge);
      this.glassEdgeMat.emissive.set(palette.glassEdge);
      this.glassBevelMat.color.set(palette.glassEdge);
      this.glassBevelMat.emissive.set(palette.glassEdge);
    } else if (isSatin) {
      this.seamlessFloorMat.color.set(palette.floorCenter);
      this.seamlessFloorMat.opacity = 0.80;
      this.seamlessFloorMat.roughness = 0.54;
      this.seamlessFloorMat.normalScale.set(0.68, 0.68);
      this.seamlessFloorMat.clearcoat = 0.42;
      this.seamlessFloorMat.clearcoatRoughness = 0.24;
      this.seamlessFloorMat.envMapIntensity = 0.95;
      this.contactMat.opacity = 0.86;
      this.shadowFloorMat.opacity = 0.26;
    } else {
      this.seamlessFloorMat.color.set(palette.floorCenter);
      this.seamlessFloorMat.opacity = 0.98;
      this.seamlessFloorMat.roughness = 1.0;
      this.seamlessFloorMat.normalScale.set(0.85, 0.85);
      this.seamlessFloorMat.clearcoat = 0.06;
      this.seamlessFloorMat.clearcoatRoughness = 0.65;
      this.seamlessFloorMat.envMapIntensity = 0.55;
      this.contactMat.opacity = 0.94;
      this.shadowFloorMat.opacity = 0.30;
    }
    this.floorMat.needsUpdate = true;
    this.seamlessFloorMat.needsUpdate = true;
  }

  /**
   * texiao applyStudioPreset 1:1 移植：背景/雾/半球光/反弹光/舞台外沿/曝光/环境强度/柔光箱
   */
  applyStudioPreset(preset, palette) {
    this.preset = preset;
    this.palette = palette;
    const scene = this.stageScene || this.world.scene;
    const near = 10 * this.scale;
    const far = 26 * this.scale;

    if (scene) {
      if (scene.background && scene.background.isColor) {
        scene.background.set(palette.bg);
      } else {
        scene.background = new THREE.Color(palette.bg);
      }
      if (scene.fog) {
        scene.fog.color.set(palette.fog);
        scene.fog.near = near;
        scene.fog.far = far;
      } else {
        scene.fog = new THREE.Fog(palette.fog, near, far);
      }
    }

    // 服装主场景与舞台共用雾色/环境强度（不设置 background，避免二次渲染清屏）
    if (this.useGarmentStudioRig && this.mainScene) {
      if (this.mainScene.fog) {
        this.mainScene.fog.color.set(palette.fog);
        this.mainScene.fog.near = near;
        this.mainScene.fog.far = far;
      } else {
        this.mainScene.fog = new THREE.Fog(palette.fog, near, far);
      }
    }

    if (this.outerApronMat) {
      this.outerApronMat.color.set(palette.floorEdge);
    }

    let exposure = 1.12;
    let hemiIntensity = 0.95;
    let keyIntensity = 2.45;
    let fillIntensity = 1.15;
    let rimIntensity = 1.95;
    let bounceIntensity = 2.2;
    let envIntensity = 0.95;
    let frontSoftbox = 3.2;
    let sideStrip = 3.8;

    if (preset === 'reference') {
      exposure = 1.12;
    } else if (preset === 'dramatic') {
      hemiIntensity = 0.58;
      keyIntensity = 2.9;
      fillIntensity = 0.50;
      rimIntensity = 2.6;
      bounceIntensity = 1.0;
      exposure = 1.06;
      envIntensity = 0.72;
      frontSoftbox = 3.8;
      sideStrip = 4.4;
    } else {
      hemiIntensity = 1.45;
      keyIntensity = 2.05;
      fillIntensity = 1.35;
      rimIntensity = 1.3;
      bounceIntensity = 1.6;
      exposure = 1.06;
      envIntensity = 1.05;
      frontSoftbox = 2.0;
    }

    if (this.lightRigs && this.lightRigs.length > 0) {
      for (const rig of this.lightRigs) {
        rig.hemiLight.color.set(palette.hemiSky);
        rig.hemiLight.groundColor.set(palette.hemiGround);
        rig.hemiLight.intensity = hemiIntensity;
        rig.keyLight.intensity = keyIntensity;
        rig.fillLight.intensity = fillIntensity;
        rig.rimLight.intensity = rimIntensity;
        rig.bounceLight.color.set(palette.floorCenter);
        rig.bounceLight.intensity = bounceIntensity;
        if (rig.softboxes && rig.softboxes.length === 2) {
          rig.softboxes[0].intensity = frontSoftbox;
          rig.softboxes[1].intensity = sideStrip;
        }
      }
    }

    if (this.stageScene) this.stageScene.environmentIntensity = envIntensity;
    if (this.useGarmentStudioRig && this.mainScene) {
      this.mainScene.environmentIntensity = envIntensity;
    }

    this.toneMappingExposure = exposure;
    if (this.world.renderer) {
      this.world.renderer.toneMappingExposure = exposure;
    }
  }

  applyPalette(palette, regenerateTextures = true) {
    this.palette = palette;

    if (regenerateTextures) {
      const oldCyc = this.cycloramaTex;
      this.cycloramaTex = createCycloramaTexture(palette);
      this.cycloramaMat.map = this.cycloramaTex;
      this.cycloramaMat.needsUpdate = true;
      oldCyc?.dispose();

      const oldSub = this.subFloorTex;
      this.subFloorTex = createSubFloorTexture(palette);
      this.fullSubFloorMat.map = this.subFloorTex;
      this.fullSubFloorMat.needsUpdate = true;
      oldSub?.dispose();

      const oldSmoked = this.smokedBaseTex;
      this.smokedBaseTex = createSmokedGlassBaseTexture(palette);
      oldSmoked?.dispose();
    }

    this.applyStudioPreset(this.preset, palette);
    this.applyFloorType(this.floorType);
  }

  setTargetColor(color) {
    const target = setGroundColor(new THREE.Color(), color || '#1e1e1e');
    this.targetColor.copy(target);
    this.currentColor.copy(target);
    const hex = typeof color === 'string' ? color : `#${target.getHexString()}`;
    this.preset = resolveStudioPresetFromBackground(hex);
    this.palette = resolveStudioPalette(hex, this.preset, true);
    this.applyPalette(this.palette, true);
  }

  setGroundType(type) {
    if (typeof type === 'string' && ['glass', 'satin', 'matte'].includes(type)) {
      this.applyFloorType(type);
    }
  }

  setFloorType(type) {
    this.applyFloorType(type);
  }

  // ---------------- AI 设计"进行中/已应用"特效 ----------------
  setGarmentEffectMode(mode) {
    this.garmentFx?.setMode(mode);
  }

  triggerGarmentCompleteEffect() {
    this.garmentFx?.triggerComplete();
  }

  setGarmentEffectAccent(hex) {
    this.garmentFx?.setAccentColor(hex);
  }

  /**
   * 按 texiao 的 4 个光效色调预设 id（cyan/gold/violet/trim）设置特效颜色；
   * 'trim' 需要调用方传入当前服装滚边色 trimColorHex。
   */
  setGarmentEffectAccentPreset(accentId, trimColorHex) {
    this.garmentFx?.setAccentColor(resolveEffectAccentHex(accentId, trimColorHex));
  }

  setGridScale() {
    // 旧版网格地面参数，新影棚地面无需处理
  }

  resize() {
    // 影棚背景与地面使用固定几何体与 Canvas 贴图，无需按分辨率更新 uniform
  }

  update(delta = 0) {
    this.elapsedTime += delta;
    // 推进 AI 编辑中/完成 特效，并把轻微的悬浮/定格缩放应用到服装本体上
    // （倒影会通过已有的 syncReflection 自动跟随，因为它每帧都读服装网格的最新世界矩阵）。
    if (this.garmentFx) {
      const fx = this.garmentFx.update(delta, this.elapsedTime);
      const modelGroup = this.world?.modelGroup;
      if (modelGroup) {
        if (!this._modelBaseScale) {
          this._modelBaseScale = modelGroup.scale.clone();
        }
        modelGroup.position.y = fx.liftY;
        modelGroup.scale.copy(this._modelBaseScale).multiplyScalar(fx.scale);
      }
      if (fx.completedJustNow) {
        this.world?.fire?.('ai_fx_complete_finished');
      }
    }
    this.syncReflection();
  }

  dispose() {
    const scene = this.stageScene;
    if (this.group && scene) {
      scene.remove(this.group);
    }
    this.garmentFx?.dispose();
    if (this.hemiLight && scene) {
      scene.remove(this.hemiLight);
    }
    if (this.rigGroup && scene) {
      scene.remove(this.rigGroup);
    }
    if (scene) {
      if (this.envTex && scene.environment === this.envTex) {
        scene.environment = null;
      }
      if (scene.background && scene.background.isColor) {
        scene.background = null;
      }
      scene.fog = null;
    }

    const mainScene = this.world?.scene;
    if (this.reflectionGroup && mainScene) {
      mainScene.remove(this.reflectionGroup);
    }
    if (this.useGarmentStudioRig && mainScene) {
      if (this.garmentRig) {
        mainScene.remove(this.garmentRig.hemiLight);
        mainScene.remove(this.garmentRig.rigGroup);
      }
      if (this.envTex && mainScene.environment === this.envTex) {
        mainScene.environment = null;
      }
      mainScene.fog = null;
    }
    this.reflectionGroup?.clear();
    this.shadowProxyGroup?.clear();
    this.reflectionPairs = [];
    this.reflectionSource = null;

    // 仅释放舞台自有资源，避免重复释放倒影/阴影代理共享的服装几何体与材质
    if (this.stageGroup) {
      this.stageGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj === this.contactMesh) {
          obj.geometry?.dispose();
          obj.material?.dispose();
          return;
        }
        if (this.reflectionGroup && this.isDescendant(obj, this.reflectionGroup)) return;
        if (this.shadowProxyGroup && this.isDescendant(obj, this.shadowProxyGroup)) return;
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      });
    }
    this._shadowMaterials.forEach((m) => m.dispose());
    this._shadowMaterials.clear();

    this.floorMaps?.dispose();
    this.cycloramaTex?.dispose();
    this.subFloorTex?.dispose();
    this.smokedBaseTex?.dispose();
    this.glassOverlayTex?.dispose();
    this.contactTex?.dispose();
    this.envTex?.dispose();

    this.group = null;
    this.stageGroup = null;
    this.baseGroup = null;
    this.overlayGroup = null;
    this.rigGroup = null;
    this.hemiLight = null;
    this.keyLight = null;
    this.fillLight = null;
    this.rimLight = null;
    this.bounceLight = null;
    this.softboxes = null;
    this.lightRigs = null;
    this.garmentRig = null;
    this.mainScene = null;
    this.reflectionGroup = null;
    this.shadowProxyGroup = null;
    this.cycloramaMesh = null;
    this.floorMesh = null;
    this.seamlessFloorMesh = null;
    this.glassOverlayMesh = null;
    this.glassEdgeMesh = null;
    this.glassBevelMesh = null;
    this.outerApronMesh = null;
    this.subFloorMesh = null;
    this.fullSubFloorMesh = null;
    this.shadowFloorMesh = null;
    this.contactMesh = null;
    this.contactGeo = null;
    this.contactMat = null;
  }

  isDescendant(obj, ancestor) {
    let node = obj;
    while (node) {
      if (node === ancestor) return true;
      node = node.parent;
    }
    return false;
  }
}

import * as THREE from 'three';

/**
 * 影棚背景与地面纹理（移植自 texiao/src/three/textures.ts）
 * 仅保留背景、地面相关的调色板与贴图生成逻辑。
 */

// Slightly deepen backdrop/floor colors so AI garment glow & particles stay clearly readable
// against both light and dark studio presets without changing garment lighting.
const STUDIO_PALETTE_DEPTH = 0.92;
const STUDIO_DEPTH_KEYS = [
  'top',
  'upperMid',
  'mid',
  'cove',
  'floorEdge',
  'floorCenter',
  'glassTint',
  'glassEdge',
  'bg',
  'fog',
];

function deepenHexColor(hex, factor) {
  const raw = String(hex || '').replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((v) => v + v).join('') : raw;
  const value = parseInt(full, 16);
  if (!Number.isFinite(value)) return hex;
  const r = Math.min(255, Math.round(((value >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((value >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((value & 255) * factor));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function deepenStudioPalette(palette) {
  const out = { ...palette };
  for (const key of STUDIO_DEPTH_KEYS) {
    if (typeof out[key] === 'string') {
      out[key] = deepenHexColor(out[key], STUDIO_PALETTE_DEPTH);
    }
  }
  return out;
}

/**
 * Computes a refined, desaturated editorial studio palette harmonized with the selected
 * garment theme color and lighting preset.
 */
export function resolveStudioPalette(bodyColorHex, preset, syncBackdrop) {
  return deepenStudioPalette(resolveStudioPaletteBase(bodyColorHex, preset, syncBackdrop));
}

function resolveStudioPaletteBase(bodyColorHex, preset, syncBackdrop) {
  const c = new THREE.Color(syncBackdrop ? bodyColorHex : '#15171a');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);

  // Neutral grayscale fallback when very low saturation (obsidian black, chalk white, slate gray)
  const isNeutral = hsl.s < 0.08;
  const hue = hsl.h;
  const baseSat = isNeutral ? 0.03 : THREE.MathUtils.clamp(hsl.s * 0.42, 0.10, 0.28);

  // Keep white garments legible by deepening the reference backdrop slightly when body is very bright
  const isWhiteGarment = syncBackdrop && hsl.l > 0.72;

  const makeHex = (sMul, l) => {
    const tmp = new THREE.Color();
    tmp.setHSL(hue, THREE.MathUtils.clamp(baseSat * sMul, 0, 0.34), THREE.MathUtils.clamp(l, 0.04, 0.96));
    return `#${tmp.getHexString()}`;
  };

  if (preset === 'reference') {
    if (isNeutral && !isWhiteGarment) {
      return {
        top: '#181a1b',
        upperMid: '#2d3032',
        mid: '#4d5153',
        cove: '#787d80',
        floorEdge: '#aeb4b8',
        floorCenter: '#dfe3e6',
        glassTint: '#aeb4b8',
        glassEdge: '#dfe3e6',
        bg: '#181a1b',
        fog: '#45494b',
        hemiSky: '#e8eef5',
        hemiGround: '#c4cacd',
        isLightBackdrop: false,
      };
    }
    const wallShift = isWhiteGarment ? -0.06 : 0;
    return {
      top: makeHex(1.05, 0.15 + wallShift * 0.4),
      upperMid: makeHex(0.95, 0.25 + wallShift * 0.7),
      mid: makeHex(0.88, 0.37 + wallShift),
      cove: makeHex(0.70, 0.54 + wallShift * 0.5),
      floorEdge: makeHex(0.42, 0.72 + wallShift * 0.25),
      floorCenter: makeHex(0.26, 0.84 + wallShift * 0.16),
      glassTint: makeHex(0.42, 0.72),
      glassEdge: makeHex(0.28, 0.84),
      bg: makeHex(1.05, 0.14 + wallShift * 0.4),
      fog: makeHex(0.82, 0.30),
      hemiSky: makeHex(0.35, 0.90),
      hemiGround: makeHex(0.40, 0.68),
      isLightBackdrop: false,
    };
  }

  if (preset === 'dramatic') {
    if (isNeutral) {
      return {
        top: '#0f1012',
        upperMid: '#1b1e21',
        mid: '#2e3236',
        cove: '#464b50',
        floorEdge: '#5b6065',
        floorCenter: '#81878d',
        glassTint: '#14171a',
        glassEdge: '#7fb3bd',
        bg: '#0f1012',
        fog: '#25282c',
        hemiSky: '#a8b8cf',
        hemiGround: '#282b30',
        isLightBackdrop: false,
      };
    }
    return {
      top: makeHex(1.15, 0.06),
      upperMid: makeHex(1.05, 0.12),
      mid: makeHex(0.95, 0.20),
      cove: makeHex(0.80, 0.30),
      floorEdge: makeHex(0.62, 0.40),
      floorCenter: makeHex(0.44, 0.54),
      glassTint: makeHex(0.95, 0.10),
      glassEdge: makeHex(0.65, 0.68),
      bg: makeHex(1.15, 0.06),
      fog: makeHex(0.9, 0.16),
      hemiSky: makeHex(0.5, 0.74),
      hemiGround: makeHex(0.7, 0.2),
      isLightBackdrop: false,
    };
  }

  // Bright studio preset
  if (isNeutral) {
    return {
      top: '#9ca3a9',
      upperMid: '#b8bfc4',
      mid: '#d2d8dc',
      cove: '#e1e5e8',
      floorEdge: '#e9ecef',
      floorCenter: '#f4f6f8',
      glassTint: '#aeb8be',
      glassEdge: '#7ebcc4',
      bg: '#b0b7bc',
      fog: '#cfd5d9',
      hemiSky: '#f6f8fa',
      hemiGround: '#ced4da',
      isLightBackdrop: true,
    };
  }
  return {
    top: makeHex(0.62, 0.64),
    upperMid: makeHex(0.55, 0.74),
    mid: makeHex(0.48, 0.82),
    cove: makeHex(0.38, 0.88),
    floorEdge: makeHex(0.28, 0.91),
    floorCenter: makeHex(0.18, 0.95),
    glassTint: makeHex(0.42, 0.68),
    glassEdge: makeHex(0.55, 0.76),
    bg: makeHex(0.58, 0.68),
    fog: makeHex(0.42, 0.81),
    hemiSky: makeHex(0.20, 0.96),
    hemiGround: makeHex(0.32, 0.78),
    isLightBackdrop: true,
  };
}

/**
 * 根据当前前端传入的背景色自动解析影棚调色板：
 * 暗色使用 reference 影棚，亮色使用 bright 影棚，并让背景与主体色相融合。
 */
export function resolveStudioPresetFromBackground(colorHex, forcedPreset) {
  let c;
  try {
    c = new THREE.Color(colorHex || '#1e1e1e');
  } catch (e) {
    c = new THREE.Color('#1e1e1e');
  }
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return forcedPreset || (hsl.l < 0.08 ? 'dramatic' : hsl.l > 0.6 ? 'bright' : 'reference');
}

export function resolveStudioPaletteFromBackground(colorHex, forcedPreset) {
  let c;
  try {
    c = new THREE.Color(colorHex || '#1e1e1e');
  } catch (e) {
    c = new THREE.Color('#1e1e1e');
  }
  const preset = resolveStudioPresetFromBackground(colorHex, forcedPreset);
  return resolveStudioPalette(`#${c.getHexString()}`, preset, true);
}

/**
 * Generates seamless 360° studio cyclorama gradient texture harmonized with the theme palette.
 */
export function createCycloramaTexture(palette) {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // UV.y = 0 at floor base, UV.y = 1 at top of studio wall.
  // Bottom 10% keeps exact floorEdge so the outer floor disc meets the cove with zero color step;
  // cove -> wall then blends gradually through cove/mid/upperMid/top.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, palette.top);
  grad.addColorStop(0.34, palette.upperMid);
  grad.addColorStop(0.58, palette.mid);
  grad.addColorStop(0.76, palette.cove);
  grad.addColorStop(0.90, palette.floorEdge);
  grad.addColorStop(1.0, palette.floorEdge);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle soft studio sweep halo band behind subject horizon
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.60, w * 0.04, w * 0.5, h * 0.60, w * 0.65);
  halo.addColorStop(0, palette.isLightBackdrop ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, h * 0.25, w, h * 0.60);

  // Fine anti-banding film grain
  const imgData = ctx.getImageData(0, 0, w, h);
  let s = 42;
  for (let i = 0; i < imgData.data.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const dither = (s / 0x7fffffff - 0.5) * 3.0;
    imgData.data[i] = THREE.MathUtils.clamp(imgData.data[i] + dither, 0, 255);
    imgData.data[i + 1] = THREE.MathUtils.clamp(imgData.data[i + 1] + dither, 0, 255);
    imgData.data[i + 2] = THREE.MathUtils.clamp(imgData.data[i + 2] + dither, 0, 255);
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-resolution seamless architectural micro-cement / Venetian plaster studio floor maps
 * with organic troweled variation, fine mineral speckle, satin center reflection falloff,
 * and radial alpha fade to blend invisibly into the curved cyclorama wall.
 */
export function createStudioFloorMaps(maxAniso) {
  const size = 512;

  // Deterministic value noise with bilinear interpolation for smooth organic plaster mottling
  const hash = (ix, iy) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const smoothNoise = (x, y, period) => {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const ix1 = (ix + 1) % period;
    const iy1 = (iy + 1) % period;

    const a = hash(ix, iy);
    const b = hash(ix1, iy);
    const c = hash(ix, iy1);
    const d = hash(ix1, iy1);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  const fbm = (nx, ny) => {
    let val = 0;
    val += smoothNoise(nx * 4, ny * 4, 4) * 0.48;
    val += smoothNoise(nx * 9, ny * 9, 9) * 0.27;
    val += smoothNoise(nx * 20, ny * 20, 20) * 0.15;
    val += smoothNoise(nx * 44, ny * 44, 44) * 0.10;
    return val;
  };

  const height = new Float32Array(size * size);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const cImg = cCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const dist = Math.hypot(dx, dy) * 2.0; // 0 center -> 1 rim

      // Layered micro-cement trowel variation + subtle mineral grain
      const macro = fbm(nx, ny);
      const swirl = smoothNoise((nx + Math.sin(ny * Math.PI * 2) * 0.04) * 6, ny * 6, 6);
      const grit = (rand() - 0.5) * 0.08;
      // Rare subtle darker/lighter mineral aggregate flecks
      const fleckRoll = rand();
      const fleck = fleckRoll > 0.992 ? -0.14 : fleckRoll < 0.005 ? 0.11 : 0;

      const h = THREE.MathUtils.clamp(macro * 0.72 + swirl * 0.28 + grit + fleck * 0.4, 0, 1);
      height[y * size + x] = h;

      // Subtle grayscale albedo modulation (tinted live by material.color!)
      const radialFalloff = 1.0 - THREE.MathUtils.smoothstep(dist, 0.22, 0.98) * 0.22;
      const shade = THREE.MathUtils.clamp((0.86 + (h - 0.5) * 0.26 + fleck) * radialFalloff, 0.58, 1.0);
      const cVal = Math.round(shade * 255);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = cVal;
      cImg.data[idx + 1] = cVal;
      cImg.data[idx + 2] = cVal;
      cImg.data[idx + 3] = 255;

      // Roughness: smoother satin polish right under the jersey, gently more matte outward
      const roughBase = THREE.MathUtils.lerp(0.28, 0.68, THREE.MathUtils.smoothstep(dist, 0.10, 0.92));
      const rough = THREE.MathUtils.clamp(roughBase + (0.5 - h) * 0.28, 0.18, 0.92);
      const rVal = Math.round(rough * 255);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Seamless radial alpha fade blending outer edge directly into cyclorama cove
      const alpha = 1.0 - THREE.MathUtils.smoothstep(dist, 0.62, 0.98);
      const aVal = Math.round(alpha * 255);
      aImg.data[idx] = aVal;
      aImg.data[idx + 1] = aVal;
      aImg.data[idx + 2] = aVal;
      aImg.data[idx + 3] = 255;
    }
  }

  // Derive subtle tactile tangent-space normal map from floor heightfield
  const strength = 1.45;
  const sampleH = (x, y) => {
    const sx = THREE.MathUtils.clamp(x, 0, size - 1);
    const sy = THREE.MathUtils.clamp(y, 0, size - 1);
    return height[sy * size + sx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dX = (sampleH(x + 1, y) - sampleH(x - 1, y)) * strength;
      const dY = (sampleH(x, y + 1) - sampleH(x, y - 1)) * strength;
      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;
      nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  const colorMap = makeTex(cCanvas, true);
  const normalMap = makeTex(nCanvas, false);
  const roughnessMap = makeTex(rCanvas, false);
  const alphaMap = makeTex(aCanvas, false);

  return {
    colorMap,
    normalMap,
    roughnessMap,
    alphaMap,
    dispose: () => {
      colorMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      alphaMap.dispose();
    },
  };
}

/**
 * Generates seamless radial floor base texture matching palette.floorCenter -> palette.floorEdge
 * so the cyclorama wall meets the reflective glass floor disc with zero visible seam.
 */
export function createSubFloorTexture(palette) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.5
  );
  grad.addColorStop(0.0, palette.floorCenter);
  grad.addColorStop(0.75, palette.floorEdge);
  grad.addColorStop(1.0, palette.floorEdge);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp optical plate-glass specular overlay texture featuring subtle
 * beveled panel seams and clean Fresnel rim falloff.
 */
export function createGlassOverlayTexture(maxAniso) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Very fine tempered-glass concentric highlight near outer edge
  const rimGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.42,
    size * 0.5,
    size * 0.5,
    size * 0.495
  );
  rimGrad.addColorStop(0, 'rgba(255,255,255,0)');
  rimGrad.addColorStop(0.75, 'rgba(220,245,248,0.16)');
  rimGrad.addColorStop(0.95, 'rgba(255,255,255,0.42)');
  rimGrad.addColorStop(1, 'rgba(255,255,255,0.12)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.498, 0, Math.PI * 2);
  ctx.fill();

  // Mask strictly to circle
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.498, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless radial floor base texture matching palette.floorCenter -> palette.floorEdge
 * (or deep smoked optical glass base when glass mode is active).
 */
export function createSmokedGlassBaseTexture(palette) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const base = new THREE.Color(palette.glassTint);
  const edge = base.clone().multiplyScalar(0.55);
  const center = base.clone().offsetHSL(0, 0, palette.isLightBackdrop ? 0.08 : 0.07);

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.5
  );
  grad.addColorStop(0.0, `#${center.getHexString()}`);
  grad.addColorStop(0.65, `#${base.getHexString()}`);
  grad.addColorStop(1.0, `#${edge.getHexString()}`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic soft radial/elongated studio contact shadow directly under the jersey hem.
 */
export function createContactShadowTexture() {
  const w = 768;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // Soft elongated directional studio shadow sweeping smoothly toward the right (key light from front-left)
  const sweep = ctx.createRadialGradient(w * 0.56, h * 0.52, 12, w * 0.56, h * 0.52, w * 0.44);
  sweep.addColorStop(0.0, 'rgba(20, 22, 24, 0.42)');
  sweep.addColorStop(0.28, 'rgba(24, 26, 28, 0.24)');
  sweep.addColorStop(0.62, 'rgba(30, 32, 34, 0.08)');
  sweep.addColorStop(1.0, 'rgba(30, 32, 34, 0)');
  ctx.save();
  ctx.translate(w * 0.56, h * 0.52);
  ctx.scale(1.0, 0.22);
  ctx.translate(-w * 0.56, -h * 0.52);
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, w, h * 4.5);
  ctx.restore();

  // Soft ambient grounding halo under jersey silhouette
  const outer = ctx.createRadialGradient(w * 0.40, h * 0.50, 8, w * 0.40, h * 0.50, w * 0.28);
  outer.addColorStop(0.0, 'rgba(14, 15, 17, 0.50)');
  outer.addColorStop(0.42, 'rgba(18, 20, 22, 0.24)');
  outer.addColorStop(0.75, 'rgba(22, 24, 26, 0.07)');
  outer.addColorStop(1.0, 'rgba(22, 24, 26, 0)');
  ctx.save();
  ctx.translate(w * 0.40, h * 0.50);
  ctx.scale(1.0, 0.26);
  ctx.translate(-w * 0.40, -h * 0.50);
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, w, h * 4.0);
  ctx.restore();

  // Tight crisp dark occlusion crease right beneath the bottom hem
  const core = ctx.createRadialGradient(w * 0.37, h * 0.50, 4, w * 0.37, h * 0.50, w * 0.16);
  core.addColorStop(0.0, 'rgba(6, 7, 8, 0.78)');
  core.addColorStop(0.55, 'rgba(10, 12, 14, 0.34)');
  core.addColorStop(1.0, 'rgba(10, 12, 14, 0)');
  ctx.save();
  ctx.translate(w * 0.37, h * 0.50);
  ctx.scale(1.0, 0.14);
  ctx.translate(-w * 0.37, -h * 0.50);
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h * 7.2);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

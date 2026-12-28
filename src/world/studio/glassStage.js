import * as THREE from 'three';

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

/**
 * Seamless high-gloss porcelain-tile studio floor shader matching the reference catalog shot.
 * - Includes Three.js `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`
 *   so linear shader colors match `subFloorMesh` and `cycloramaMesh` identically with zero seams.
 * - Bright pale-silver glazed finish with a soft front-left studio pool & clean rear horizon roll-off.
 * - Crystal-clear center reflection lane + crisp Fresnel grazing sheen like polished ceramic tile.
 */
export function createOpticalGlassTopMaterial(initialPalette) {
  const uniforms = {
    uFloorCenter: { value: new THREE.Color(initialPalette.floorCenter) },
    uFloorEdge: { value: new THREE.Color(initialPalette.floorEdge) },
    uHorizonColor: { value: new THREE.Color(initialPalette.mid) },
    uZenithColor: { value: new THREE.Color(initialPalette.top) },
    uIsLight: { value: initialPalette.isLightBackdrop ? 1.0 : 0.0 },
    uRadius: { value: 4.85 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vLocalXZ = position.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uFloorCenter;
      uniform vec3 uFloorEdge;
      uniform vec3 uHorizonColor;
      uniform vec3 uZenithColor;
      uniform float uIsLight;
      uniform float uRadius;

      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float r = length(vLocalXZ);
        float rNorm = clamp(r / uRadius, 0.0, 1.0);
        if (rNorm > 1.0) discard;

        vec3 N = vec3(0.0, 1.0, 0.0);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = clamp(dot(N, V), 0.0, 1.0);

        // Ultra-smooth vitrified porcelain Schlick Fresnel (IOR ~ 1.56 -> F0 = 0.048)
        float fresnel = 0.048 + (1.0 - 0.048) * pow(1.0 - NdotV, 2.75);

        // Bright front-left studio softbox pool mirroring the reference photo's floor gradient
        vec2 poolDelta = (vLocalXZ - vec2(-0.85, 0.85)) / vec2(2.75, 2.25);
        float poolGlow = exp(-dot(poolDelta, poolDelta) * 1.15);

        // Subtle cool falloff toward the right side and rear cove
        float rearFade = smoothstep(-0.2, -3.9, vLocalXZ.y);
        float rightShade = smoothstep(0.6, 3.6, vLocalXZ.x) * 0.20;

        // Clean bright glazed porcelain base color (exact match to subFloor linear space)
        vec3 floorTone = mix(uFloorCenter, uFloorEdge, smoothstep(0.20, 0.90, rNorm));
        floorTone = mix(floorTone, uFloorCenter * 1.16 + vec3(0.03), poolGlow * 0.52);
        floorTone = mix(floorTone, uFloorEdge * 0.88, rearFade * 0.42 + rightShade);

        // Crisp grazing mirror sheen reflecting the clean studio tone like liquid-flat porcelain
        vec3 R = reflect(-V, N);
        float skyMix = smoothstep(0.0, 0.48, clamp(R.y, 0.0, 1.0));
        vec3 mirrorLift = mix(uFloorCenter * 1.08, mix(uHorizonColor, uFloorCenter, 0.58), skyMix);
        vec3 col = mix(floorTone, mirrorLift, fresnel * 0.48);

        // Razor-clean tight porcelain glaze specular highlights (mirror-smooth finish!)
        vec3 Lkey = normalize(vec3(-0.34, 0.66, 0.67));
        vec3 Hkey = normalize(Lkey + V);
        float specTight = pow(max(dot(N, Hkey), 0.0), 185.0) * 0.48;
        float specSoft = pow(max(dot(N, Hkey), 0.0), 28.0) * 0.12;

        vec3 Lrim = normalize(vec3(0.42, 0.50, -0.76));
        vec3 Hrim = normalize(Lrim + V);
        float specRim = pow(max(dot(N, Hrim), 0.0), 140.0) * 0.26;

        col += vec3(1.0, 0.997, 0.992) * (specTight + specSoft) * (1.0 - rearFade * 0.42);
        col += vec3(0.95, 0.98, 1.0) * specRim;

        // Whisper-light dither (keeps surface silky smooth with zero visible grain)
        col += (hash21(vLocalXZ * 96.0) - 0.5) * 0.0012;

        // Ultra-clear corridor directly below jersey hem & woven jock tag for mirror-sharp reflection
        vec2 reflLane = (vLocalXZ - vec2(0.0, 0.52)) / vec2(1.12, 1.68);
        float clearWindow = exp(-dot(reflLane, reflLane) * 1.38);

        // Feathered outer edge melts invisibly into cyclorama cove at r=4.8
        float edgeFeather = 1.0 - smoothstep(0.76, 0.985, rNorm);

        // Near-zero haze over reflection lane, crisp glossy Fresnel polish across surrounding floor
        float baseAlpha = mix(0.03, 0.28, smoothstep(0.08, 0.65, rNorm));
        float glazeAlpha = poolGlow * 0.20 + fresnel * 0.24 + (specTight + specRim) * 0.72 + specSoft * 0.20;
        float alpha = (baseAlpha * (1.0 - clearWindow * 0.90) + glazeAlpha) * edgeFeather;
        alpha = clamp(alpha, 0.0, uIsLight > 0.5 ? 0.68 : 0.72);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  function updatePalette(palette) {
    uniforms.uFloorCenter.value.set(palette.floorCenter);
    uniforms.uFloorEdge.value.set(palette.floorEdge);
    _tmpColorA.set(palette.mid);
    _tmpColorB.set(palette.top);
    uniforms.uHorizonColor.value.copy(_tmpColorA);
    uniforms.uZenithColor.value.copy(_tmpColorB);
    uniforms.uIsLight.value = palette.isLightBackdrop ? 1.0 : 0.0;
  }

  return {
    material,
    updatePalette,
    dispose() {
      material.dispose();
    },
  };
}

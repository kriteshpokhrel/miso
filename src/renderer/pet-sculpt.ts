import * as THREE from 'three';
import type { SpeciesId } from '../shared/species.js';

export type AttachMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) => THREE.Mesh;

const smooth = THREE.MathUtils.smoothstep;
const ink = new THREE.Color('#30283d');
const blush = new THREE.Color('#fa898d');

export const STAGE_SCALE = 0.93;

export function createStage() {
  const root = new THREE.Group();
  // Leave room for paws and curled tips in front of the tilted camera.
  root.scale.setScalar(STAGE_SCALE);
  root.position.y = 0.16;
  return root;
}

/** Interpolate distances, not final colors, to keep small markings smooth at any scale. */
export function sculptCoat(species: SpeciesId, attach: AttachMesh) {
  const jelly = species === 'octopus';
  const panda = species === 'panda';
  const cat = species === 'cat';
  const material = new THREE.MeshPhysicalMaterial({
    roughness: jelly ? 0.43 : 0.96, clearcoat: jelly ? 0.24 : 0,
    clearcoatRoughness: 0.36, sheen: jelly ? 0 : 0.36, sheenColor: '#eedfff', sheenRoughness: 0.85,
  });
  const contrast = new THREE.Color();
  material.onBeforeCompile = shader => {
    shader.uniforms.contrastCoat = { value: contrast };
    shader.uniforms.darkCoat = { value: ink };
    shader.uniforms.blush = { value: blush };
    shader.vertexShader = `attribute vec4 coatMask; varying vec4 mask;\n` + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nmask = coatMask;');
    shader.fragmentShader = `uniform vec3 contrastCoat, darkCoat, blush; varying vec4 mask;\n` +
      shader.fragmentShader.replace('#include <color_fragment>', `
        diffuseColor.rgb = mix(diffuseColor.rgb, contrastCoat, smoothstep(-0.09, 0.09, mask.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, darkCoat, smoothstep(-0.065, 0.065, mask.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, blush, 0.76 * smoothstep(-0.18, 0.76, mask.z));
        diffuseColor.rgb *= mask.w;
      `);
  };
  function surface(parent: THREE.Object3D, part: 'head' | 'body' | 'ear') {
    const head = part === 'head';
    const ear = part === 'ear';
    const geometry = new THREE.SphereGeometry(1, head ? 64 : 36, head ? 44 : 24);
    const positions = geometry.getAttribute('position');
    const masks = new THREE.BufferAttribute(new Float32Array(positions.count * 4), 4);
    geometry.setAttribute('coatMask', masks);
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      const u = Math.abs(x);
      const front = smooth(z, 0, 0.45);
      const oval = (cx: number, cy: number, w: number, h: number) =>
        Math.hypot((u - cx) / w, (y - cy) / h);
      let width = 1 - 0.2 * y;
      let depth = 1 - 0.12 * y;
      let marking = 2 * front - 1 - oval(0, -0.09, 0.62, 0.79);
      let dark = -1, pink = -1;
      let shade = 0.97 - 0.54 * smooth(y, 0.02, 0.73) - 0.24 * smooth(-y, 0.65, 1);
      if (head) {
        const cheek = Math.exp(-((y + 0.27) ** 2) * 7);
        width = jelly ? 1 + 0.11 * y : 0.96 + cheek * 0.105 + y * y * 0.15;
        depth = 1 + 0.08 * y * y;
        const muzzle = oval(cat ? 0.12 : 0, -0.38, cat ? 0.31 : 0.46, 0.32);
        marking = 2 * front - 1 - muzzle;
        if (jelly) marking = -y - 0.49 - 0.055 * Math.cos(8 * x);
        else depth += front * Math.exp(-muzzle * muzzle) * (cat ? 0.26 : panda ? 0.27 : 0.51);
        if (panda) {
          const patch = oval(0.39 - y * 0.22, 0, 0.303, 0.444);
          dark = 2 * front - 1 - patch;
        }
        pink = 2 * front - 1 - oval(0.68, -0.295, 0.155, 0.097);
        shade = 1 + 0.14 * y - 0.2 * smooth(-y, 0.6, 1)
          - front * 0.32 * (1 - smooth(oval(0.42, 0, 0.39, 0.49), 0.62, 1.12));
        if (cat) {
          // Two soft points grow out of the cheek rather than separate cones.
          width += smooth(u, 0.81, 0.98) * (0.067 * Math.exp(-146 * (y + 0.22) ** 2)
            + 0.06 * Math.exp(-170 * (y + 0.42) ** 2));
        }
      } else if (ear) {
        width = 1 - y * 0.35;
        depth = 1 - y * 0.2;
        marking = 1;
        shade = 0.94 - 0.34 * smooth(y, 0.15, 1);
      } else if (panda) {
        dark = y - 0.09 - z * 0.21;
      }
      positions.setXYZ(i, x * width, y, z * depth + (ear ? 0.3 * y * y : 0));
      masks.setXYZW(i, marking, dark, pink, shade);
    }
    geometry.computeVertexNormals();
    return attach(geometry, material, parent);
  }
  function paint(base: THREE.Color, accent: THREE.Color): void {
    material.color.copy(base);
    contrast.copy(accent);
  }
  return { material, surface, paint };
}

export function contactShadow(parent: THREE.Object3D, attach: AttachMesh) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 offset;
      void main() {
        offset = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec2 offset;
      void main() {
        float weight = max(0.0, 1.0 - dot(offset, offset));
        gl_FragColor = vec4(0.025, 0.012, 0.048, 0.34 * weight * weight);
        #include <colorspace_fragment>
      }`,
  });
  const shadow = attach(new THREE.PlaneGeometry(2.15, 1.48), material, parent);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.name = 'contact-shadow';
  return { shadow, material };
}

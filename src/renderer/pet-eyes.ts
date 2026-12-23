import * as THREE from 'three';
import type { AttachMesh } from './pet-sculpt.js';
import type { CharacterPose } from './pet-model.js';

// An asymmetric close/open envelope, with one quick second blink in the sequence.
export function blinkClosure(seconds: number): number {
  const phase = seconds % 19;
  for (const start of [2.74, 7.36, 7.72, 11.09, 17.13]) {
    const t = phase - start;
    if (t >= 0 && t < 0.23) return t < 0.075
      ? THREE.MathUtils.smoothstep(t, 0, 0.075) : 1 - THREE.MathUtils.smoothstep(t, 0.094, 0.23);
  }
  return 0;
}

/** One convex lens per eye. Moving the lid boundary never squashes the iris or highlights. */
export function createEyes(parent: THREE.Object3D, attach: AttachMesh, ink: THREE.Material,
  browColor: THREE.Material, spacing: number, z: number, size: number) {
  const gaze = { position: new THREE.Vector3() };
  const closure = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { gaze: { value: gaze.position }, closure },
    vertexShader: `varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec2 p;
      uniform vec3 gaze;
      uniform float closure;
      float disc(vec2 v, float r) {
        float aa = max(fwidth(length(v)), 0.012);
        return 1.0 - smoothstep(r - aa * 0.5, r + aa * 0.5, length(v));
      }
      void main() {
        vec2 q = p - gaze.xy * 4.0;
        float lid = mix(1.02, 0.11, closure) - p.x*p.x * 0.23;
        float lower = mix(-1.03, 0.08, closure) - p.x*p.x * 0.23;
        vec3 color = vec3(1.0, 0.93, 0.85) * (1.0 - 0.32 * smoothstep(0.55, 1.0, length(p)));
        vec3 iris = mix(vec3(0.40,0.24,0.85), vec3(0.033,0.014,0.10), smoothstep(-0.86,0.34,q.y));
        color = mix(color,vec3(0.022,0.011,0.052),disc(q,0.84));
        color = mix(color,iris,disc(q,0.76));
        color = mix(color,vec3(0.012,0.006,0.026),disc(q+vec2(0.0,-0.07),0.59));
        color *= 0.52 + 0.48 * smoothstep(0.0,0.42,lid-p.y);
        color = mix(color,vec3(1.0),disc(q-vec2(-0.26,0.32),0.18));
        color = mix(color,vec3(0.94,0.86,1.0),disc(q-vec2(0.26,-0.28),0.078));
        if (p.y > lid || p.y < lower) discard;
        if (p.y > lid-0.068 || length(p)>0.97) color = vec3(0.04,0.018,0.053);
        gl_FragColor = vec4(color,1.0);
        #include <colorspace_fragment>
      }`,
  });
  const eyes = [-1, 1].map(side => {
    const socket = new THREE.Group();
    socket.name = side < 0 ? 'eye-left' : 'eye-right';
    socket.position.set(side * spacing, 0.018, z);
    socket.rotation.y = side * 0.23;
    parent.add(socket);
    const lens = attach(new THREE.SphereGeometry(1, 32, 20), material, socket);
    lens.scale.set(0.232 * size, 0.267 * size, 0.119 * size);
    function arc(surface: THREE.Material, width: number, height: number, radius: number) {
      const curve = new THREE.CatmullRomCurve3([-1, 0, 1].map(t =>
        new THREE.Vector3(t * width * size, (1 - t * t) * height, (1 - t * t) * 0.026)));
      const line = attach(new THREE.TubeGeometry(curve, 16, radius, 7), surface, parent);
      line.rotation.y = side * 0.29;
      return line;
    }
    const closed = arc(ink, 0.158, 0.054, 0.023);
    closed.name = side < 0 ? 'closed-eye-left' : 'closed-eye-right';
    closed.position.set(side * spacing, 0.01, z + 0.073);
    const brow = arc(browColor, 0.106, 0.031, 0.019);
    brow.position.set(side * spacing, 0.32 * size, z - 0.075);
    return { socket, closed, brow, gaze, side };
  });
  function pose(state: CharacterPose, time: number, x: number, y: number, shut: boolean, rest: number, ease: number) {
    const startled = state.motion?.state === 'falling';
    const angry = !startled && state.mood === 'irritated';
    const typing = state.mood === 'mimicking';
    const blink = state.reducedMotion || startled ? 0 : blinkClosure(time);
    closure.value = Math.max(blink, angry ? 0.14 : rest * 0.36);
    gaze.position.set(x * 0.043, -y * 0.044 - (typing ? 0.046 : 0), 0);
    for (const { socket, closed, brow, side } of eyes) {
      closed.visible = !startled && (shut || blink > 0.89);
      closed.scale.y = state.mood === 'sleeping' ? -0.68 : 1;
      socket.visible = !closed.visible;
      socket.scale.y = startled ? 1.08 : angry ? 0.68 : 1;
      const angle = side * (startled ? -0.32 : angry ? 0.4 : typing ? -0.13 : -0.06);
      brow.rotation.z += (angle - brow.rotation.z) * ease;
      brow.position.y += ((startled ? 0.38 : angry ? 0.24 : 0.32) * size - brow.position.y) * ease;
    }
  }
  return { eyes, material, pose };
}

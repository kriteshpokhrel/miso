import * as THREE from 'three';
import { createCompanionKit } from './companion-kit.js';
import { SoftLimb } from './soft-limb.js';
import { createIdlePose, poseCareHead, type CharacterPose, type PetModel } from './pet-model.js';
import { DEFAULT_SETTINGS } from '../shared/contracts.js';

export function createOctopusModel(): PetModel {
  const kit = createCompanionKit('octopus');
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.4, 0);
  kit.character.add(head);
  const mantle = kit.coat.surface(head, 'head');
  mantle.name = 'body';
  const face = kit.face(head, mantle, mantle, 0.351, 0.562, 1.07, 0.61);
  kit.setAppearance(DEFAULT_SETTINGS);
  const cupGeometry = new THREE.TorusGeometry(0.047, 0.014, 6, 12);
  const arms = Array.from({ length: 8 }, (_, index) => {
    const angle = index / 8 * Math.PI * 2 + Math.PI / 8;
    const points = Array.from({ length: 9 }, (_, point) =>
      new THREE.Vector3(Math.sin(angle) * (0.22 + point * 0.12), 0.6 - point * 0.05, Math.cos(angle) * (0.22 + point * 0.12)));
    const skin = new SoftLimb(points, [0.18, 0.216, 0.2, 0.164, 0.131, 0.1, 0.077, 0.055, 0.004], 32, 14);
    const mesh = kit.mesh(skin.geometry, kit.fur, kit.character);
    mesh.name = `octopus-arm-${index}`;
    const cups = Array.from({ length: 3 }, () => {
      const cup = kit.mesh(cupGeometry, kit.accent, kit.character);
      cup.rotation.x = Math.PI / 2;
      return cup;
    });
    return { angle, points, skin, cups, index };
  });
  const idlePose = createIdlePose(kit.flutter);
  let cycle = 0;
  function pose(state: CharacterPose, elapsed: number, delta = 1 / 30): void {
    const frame = kit.update(state, elapsed, delta);
    const { time, sleep, eat, walk, rest, compression } = frame;
    if (frame.walking) cycle += frame.dt * (frame.home ? 120 : frame.movement.speed) / 55;
    const breath = Math.sin(time * 1.8) * 0.009;
    head.position.set(0, 1.32 - sleep * 0.56 - rest * 0.055 - eat * 0.3 + breath - compression * 0.1,
      eat * 0.13 + walk * 0.03);
    head.rotation.set(frame.lookY * 0.22 + eat * 0.32, frame.lookX * 0.48,
      state.mood === 'irritated' ? Math.sin(time * 5) * 0.035 : 0);
    head.rotation.z += frame.affection * 0.16 + frame.carried * 0.1;
    if (frame.typing) head.rotation.x += 0.13;
    mantle.scale.set(0.834 + sleep * 0.09 + compression * 0.04, 1.025 - sleep * 0.36 + breath - compression * 0.09, 0.614);
    const gesture = idlePose(head, state, time);
    poseCareHead(head, state);
    face.pose(state, time, frame.lookX, frame.lookY, frame.ease);
    for (const arm of arms) {
      const phase = cycle * Math.PI * 2 + arm.index * Math.PI * 0.75;
      const wave = Math.sin(phase);
      const front = arm.index === 0 || arm.index === 7;
      const greeting = arm.index === 1 && !frame.airborne && !frame.typing && !frame.eating
        ? Math.max(frame.affection, state.mood === 'idle' && !frame.walking && !state.reducedMotion
          ? Math.max(0, Math.sin(time * 0.71)) ** 8 : 0) : 0;
      for (let index = 0; index < arm.points.length; index++) {
        const t = index / (arm.points.length - 1);
        const outer = t * t;
        const curl = Math.sin(time * 1.4 + arm.index * 0.8) * 0.025;
        const tip = THREE.MathUtils.smoothstep(t, 0.62, 1);
        let radius = 0.18 + Math.sin(t * 2.14) * (1.02 - sleep * 0.33)
          + greeting * outer * Math.sin(time * 6) * 0.115;
        let y = 0.65 - Math.sin(Math.min(t * 2.9, Math.PI / 2)) * 0.49 + tip * (0.245 + curl)
          - (1 - t) ** 2 * sleep * 0.3 + Math.max(0, wave) * walk * Math.sin(t * Math.PI) * 0.13
          + greeting * outer * 0.77 + frame.carried * (1 - t) * 0.06;
        let x = Math.sin(arm.angle) * radius;
        let z = Math.cos(arm.angle) * radius + Math.cos(phase) * walk * t * 0.26;
        if (front) {
          z += outer * (gesture.stretch * 0.36 + gesture.dangle * 0.13);
          y += outer * (arm.index ? -1 : 1) * gesture.swing * 0.19;
          if (arm.index === 7) {
            y += gesture.groom * outer * 0.67;
            x *= 1 - gesture.groom * outer * 0.78;
          }
        }
        if (state.mood === 'purring') y += outer * 0.22;
        if (state.mood === 'irritated') { radius += outer * 0.1; x = Math.sin(arm.angle) * radius; y += outer * 0.48; }
        if (frame.airborne) {
          x += Math.sin(arm.angle) * outer * 0.12;
          y += outer * (frame.falling ? 0.5 : 0.22);
        } else if (front && (frame.typing || frame.eating || state.mood === 'playing')) {
          const reach = outer * (frame.typing || frame.eating ? 1 : 0.7);
          const targetX = (arm.index === 0 ? 1 : -1) * (frame.typing ? 0.24 : 0.17);
          x += (targetX - x) * reach;
          z += ((frame.typing ? 0.81 : 1.04) - z) * reach;
          if (frame.typing) z = Math.min(z, 0.91);
          y += ((frame.typing ? 0.2 + Math.sin(time * 13 + arm.index) * 0.035
            : frame.eating ? 0.23 + Math.sin(time * 5) * 0.025 : 0.35 + Math.sin(time * 3 + arm.index) * 0.12) - y) * reach;
        }
        if (front && state.prop === 'catch') {
          const side = arm.index === 0 ? 1 : -1;
          x += (side * 0.43 - x) * outer;
          y += (0.32 + side * 0.15 * Math.sin((state.sceneTime ?? 0) * 4) - y) * outer;
        }
        arm.points[index]!.set(x, y, z);
      }
      arm.skin.update();
      for (let index = 0; index < arm.cups.length; index++) {
        const cup = arm.cups[index]!;
        cup.position.copy(arm.points[index + 4]!);
        const tilt = index * 0.66;
        const offset = 0.127 - index * 0.027;
        cup.position.y -= Math.cos(tilt) * offset;
        cup.position.x += Math.sin(arm.angle) * Math.sin(tilt) * offset;
        cup.position.z += Math.cos(arm.angle) * Math.sin(tilt) * offset;
        cup.rotation.set(Math.PI / 2 - tilt, arm.angle, 0, 'YXZ');
        cup.scale.setScalar(1 - index * 0.19);
      }
    }
  }
  return { root: kit.root, pose, setAppearance: kit.setAppearance, diagnostics: kit.diagnostics, dispose: kit.dispose };
}

import * as THREE from 'three';
import { createCompanionKit } from './companion-kit.js';
import { SoftLimb } from './soft-limb.js';
import { legJoint, pawStep, strideWeight, walkBob, WALK_CYCLE_PIXELS } from './cat-gait.js';
import { createIdlePose, poseCareHead, type CharacterPose, type PetModel } from './pet-model.js';
import { DEFAULT_SETTINGS } from '../shared/contracts.js';

export function createQuadrupedModel(species: 'dog' | 'panda'): PetModel {
  const kit = createCompanionKit(species);
  const panda = species === 'panda';
  const body = kit.coat.surface(kit.character, 'body');
  body.position.y = 0.77;
  body.name = 'body';
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.65, 0.06);
  kit.character.add(head);
  const skull = kit.coat.surface(head, 'head');
  if (panda) skull.scale.set(0.89, 0.75, 0.59);
  else skull.scale.set(0.777, 0.7, 0.55);
  const face = kit.face(head, skull, body, panda ? 0.346 : 0.332, panda ? 0.55 : 0.535, panda ? 0.86 : 1, panda ? 0.684 : 0.758);
  kit.oval(head, kit.ink, [0, -0.214, panda ? 0.71 : 0.79], [panda ? 0.088 : 0.121, 0.072, 0.063]);
  const ears = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (panda ? 0.6 : 0.64), panda ? 0.55 : 0.35, -0.04);
    head.add(pivot);
    if (panda) {
      kit.oval(pivot, kit.ink, [0, 0, 0], [0.24, 0.25, 0.16]);
      kit.oval(pivot, kit.accent, [0, 0, 0.15], [0.125, 0.14, 0.035]);
    } else {
      const flap = kit.coat.surface(pivot, 'ear');
      flap.position.set(side * 0.08, -0.27, 0.17);
      flap.scale.set(0.235, 0.51, 0.195);
      flap.rotation.x = -0.26;
    }
    return pivot;
  });
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.39);
  kit.character.add(tail);
  if (panda) kit.oval(tail, kit.accent, [0, 0, 0], [0.18, 0.18, 0.18]);
  else {
    const tuft = new SoftLimb([new THREE.Vector3(), new THREE.Vector3(0, 0.22, -0.33),
      new THREE.Vector3(0, 0.54, -0.39), new THREE.Vector3(0, 0.75, -0.23), new THREE.Vector3(0, 0.79, -0.12)],
      [0.114, 0.135, 0.14, 0.094, 0.006], 24);
    kit.mesh(tuft.geometry, kit.fur, tail);
  }

  const legs = Array.from({ length: 4 }, (_, index) => {
    const side = index % 2 ? 1 : -1;
    const front = index < 2;
    const points = Array.from({ length: 6 }, (_, point) => new THREE.Vector3(side * 0.25, 0.95 - point * 0.16, front ? 0.32 : -0.35));
    const skin = new SoftLimb(points, front ? [0.025, 0.145, 0.13, 0.105, 0.08, 0.085] : [0.025, 0.2, 0.18, 0.14, 0.09, 0.085]);
    const surface = panda ? kit.ink : kit.fur;
    const leg = kit.mesh(skin.geometry, surface, kit.character);
    leg.name = `leg-${index}`;
    const paw = kit.oval(kit.character, panda ? kit.ink : kit.accent, [side * 0.34, 0.13, front ? 0.45 : -0.35],
      [panda ? 0.2 : 0.17, 0.13, 0.22]);
    paw.name = `paw-${index}`;
    return { points, skin, paw, side, front, offset: [0, 0.5, 0.75, 0.25][index]! };
  });
  kit.setAppearance(DEFAULT_SETTINGS);
  const idlePose = createIdlePose(kit.flutter);
  let cycle = 0;
  function pose(state: CharacterPose, elapsed: number, delta = 1 / 30): void {
    const frame = kit.update(state, elapsed, delta);
    const { time, walk, sleep, eat, rest, compression } = frame;
    if (frame.walking) cycle += frame.dt * (frame.home ? 120 : frame.movement.speed) / WALK_CYCLE_PIXELS;
    const weight = frame.airborne ? 0 : strideWeight(walk, kit.character.rotation.y);
    const bob = walkBob(cycle) * weight * (panda ? 0.02 : 0.015);
    const transfer = Math.sin(cycle * Math.PI * 2) * weight;
    const sway = transfer * (panda ? 0.052 : 0.026)
      + (panda ? Math.sin(time * 1.18) * 0.032 * (1 - sleep) * (1 - walk) : 0);
    body.rotation.z = -transfer * (panda ? 0.05 : 0.03);
    const breath = Math.sin(time * (panda ? 1.7 : 2.2)) * (0.008 - walk * 0.005);
    const leap = frame.movement.state === 'hopping' ? Math.sin(frame.movement.progress * Math.PI) : 0;
    body.position.set(sway - sleep * 0.22, 0.77 + walk * 0.12 - sleep * 0.37 - rest * 0.055 + breath + bob - compression * 0.05, -walk * 0.12);
    body.scale.set((panda ? 0.705 : 0.54) - walk * 0.09 + sleep * 0.14,
      (panda ? 0.7 : 0.68) - walk * 0.22 - sleep * 0.33 - compression * 0.08, 0.5 + walk * 0.27 + sleep * 0.1);
    head.position.set(sleep * 0.51 + sway * 1.4, 1.65 - walk * 0.14 - sleep * 0.93 - rest * 0.08 - eat * 0.55 + breath + bob * 0.5 - compression * 0.12,
      0.06 + walk * 0.43 + eat * 0.24 + sleep * 0.18);
    head.scale.setScalar(1 - walk * 0.12 - sleep * 0.15);
    head.rotation.set(frame.lookY * 0.22 + eat * (0.58 + Math.sin(time * 6) * 0.025),
      frame.lookX * 0.48, -sleep * 0.25 + (state.mood === 'irritated' ? -0.07 : 0));
    head.position.y += frame.carried * 0.08 - frame.affection * 0.09;
    head.rotation.z += frame.affection * Math.sin(time * (panda ? 1.65 : 3.4)) * 0.15 + sway;
    if (frame.typing) head.rotation.x += 0.14 + Math.sin(time * 3) * 0.025;
    const gesture = idlePose(head, state, time);
    body.scale.z += gesture.stretch * 0.18;
    body.rotation.x = gesture.stretch * 0.31;
    poseCareHead(head, state);
    face.pose(state, time, frame.lookX, frame.lookY, frame.ease);
    for (let index = 0; index < ears.length; index++) {
      const side = index === 0 ? -1 : 1;
      const ear = ears[index]!;
      const swing = Math.sin(cycle * Math.PI * 4 + side * 0.34) * walk;
      const spread = panda ? 0.1 : 0.14 + swing * 0.105 + compression * 0.28 + frame.affection * 0.17;
      ear.rotation.z += (side * (spread + (frame.falling ? 0.3 : 0)) - ear.rotation.z) * frame.ease;
      const lag = -swing * 0.15 - leap * 0.32 - head.rotation.x * 0.57 + frame.carried * 0.13;
      if (!panda) ear.rotation.x += (lag - ear.rotation.x) * frame.ease;
    }
    tail.position.set(0, 0.5 + walk * 0.2 - sleep * 0.25, -0.39 - walk * 0.4);
    tail.rotation.y = panda ? 0 : (1 - walk) * -1.13 + Math.sin(time * (state.mood === 'purring' ? 10 : 4)) * (0.09 + frame.affection * 0.42) * (1 - sleep);
    tail.rotation.z = panda ? 0 : -1.15 * (1 - walk) * (1 - sleep);
    if (!panda) tail.position.x = 0.35 * (1 - walk) - sleep * 0.88;
    tail.rotation.x = sleep * 0.7;
    for (const leg of legs) {
      const step = pawStep(cycle + leg.offset, weight);
      const forward = step.forward;
      const lift = step.lift * (panda ? 0.78 : 1.06);
      const groom = leg.front && leg.side < 0 ? gesture.groom : 0;
      const kick = leg.front ? gesture.swing * leg.side : 0;
      leg.paw.rotation.x = step.roll + kick * 0.36 + groom * 0.55;
      const reach = leg.front && (frame.typing || state.mood === 'playing' || frame.falling || frame.flight);
      const tapping = frame.typing ? Math.sin(time * 13 + leg.side * Math.PI / 2) * 0.035 : 0;
      const x = leg.side * ((panda ? 0.44 : 0.34) - sleep * 0.14 + (frame.falling ? 0.36 : 0)
        - (frame.typing && leg.front ? 0.13 : 0) - groom * 0.15);
      const y = 0.13 + lift + (reach ? frame.falling ? 0.85 : frame.flight ? 0.28 : frame.typing ? 0.18 + tapping : Math.max(0, Math.sin(time * 3 + leg.offset)) * 0.25 : 0)
        + (frame.airborne && !leg.front ? 0.15 : 0) + (leg.front ? frame.carried * 0.066 : 0) + groom * 0.92 + kick * 0.07;
      const z = (leg.front ? 0.45 : -0.35 - walk * 0.18) + forward + (frame.typing && leg.front ? 0.36 : 0)
        + (frame.flight && leg.front ? 0.24 : 0) + sleep * (leg.front ? 0.01 : 0.18)
        + (leg.front ? gesture.stretch * 0.48 + gesture.dangle * 0.14 + kick * 0.15 + groom * 0.39 : 0);
      const hug = panda && leg.front && state.prop === 'catch' ? THREE.MathUtils.smoothstep(state.sceneTime ?? 0, 0, 1) : 0;
      leg.paw.position.set(x - leg.side * hug * 0.21, y + hug * 0.33, z + hug * 0.38);
      const hipY = 0.75 - sleep * 0.35 + bob - compression * 0.08 + leg.side * body.rotation.z * 0.34;
      const hipZ = leg.front ? 0.32 + walk * 0.1 : -0.35 - walk * 0.18;
      const joint = legJoint(hipY, hipZ, leg.paw.position.y, leg.paw.position.z, leg.front ? 1 : -1);
      leg.points[0]!.set(leg.side * 0.22 - sleep * 0.16, 0.98 - sleep * 0.52, leg.front ? 0.22 : -0.3);
      const shoulder = leg.side * (panda ? 0.5 : 0.34) + sway;
      leg.points[1]!.set(shoulder * 0.9, hipY + 0.1, hipZ * 0.86);
      leg.points[2]!.set(shoulder, hipY, hipZ);
      const elbow = leg.front && !reach ? THREE.MathUtils.lerp(0.47, joint.z, Math.max(walk, sleep, gesture.stretch, groom)) : joint.z;
      leg.points[3]!.set((leg.paw.position.x + shoulder) / 2, joint.y, elbow);
      leg.points[4]!.lerpVectors(leg.points[3]!, leg.paw.position, 0.58).z -= (leg.front ? 0.025 : 0.11) * weight;
      leg.points[5]!.copy(leg.paw.position).y += 0.035;
      leg.skin.update();
    }
    kit.character.rotation.z = state.mood === 'playing' ? Math.sin(time * 3) * 0.025 : 0;
  }
  return { root: kit.root, pose, setAppearance: kit.setAppearance, diagnostics: kit.diagnostics, dispose: kit.dispose };
}

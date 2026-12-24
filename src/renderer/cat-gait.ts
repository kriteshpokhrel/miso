import { STAGE_SCALE } from './pet-sculpt.js';

export const WALK_YAW = 1.22;
export const WALK_CYCLE_PIXELS = 0.6 * Math.sin(WALK_YAW) * 236 / 2.82 * STAGE_SCALE;

export function walkBob(cycle: number): number {
  return (1 - Math.cos(cycle * Math.PI * 4)) / 2;
}

export function pawStep(cycle: number, weight = 1) {
  const phase = ((cycle % 1) + 1) % 1;
  const stance = 0.7;
  const swing = Math.max(0, (phase - stance) / (1 - stance));
  // Keep the ground velocity through toe-off and touchdown; recover one
  // stride only while airborne. A flat lift tangent avoids a hard stomp.
  const recovery = swing * swing * (3 - 2 * swing);
  const arc = Math.sin(swing * Math.PI) ** 2 * weight;
  return { forward: (0.21 - 0.6 * phase + 0.6 * recovery) * weight,
    lift: arc * 0.16, roll: arc * (0.48 - 0.78 * swing) };
}

export function strideWeight(blend: number, yaw: number): number {
  return blend * Math.min(1, Math.abs(yaw) / WALK_YAW);
}

export function legJoint(hipY: number, hipZ: number, footY: number, footZ: number, bend: -1 | 1) {
  const dy = footY - hipY;
  const dz = footZ - hipZ;
  const distance = Math.max(0.001, Math.hypot(dy, dz));
  const height = Math.sqrt(Math.max(0, 0.36 ** 2 - (distance / 2) ** 2));
  return { y: (hipY + footY) / 2 - dz / distance * height * bend, z: (hipZ + footZ) / 2 + dy / distance * height * bend };
}

import type { Object3D } from 'three';
import type { Attention, CarePreview, CoatColors, Mood, PetActivity, PetMotion, Settings } from '../shared/contracts.js';

export type PetAppearance = CoatColors & Partial<Pick<Settings, 'hat' | 'scarf' | 'glasses' | 'backpack' | 'seasonal'>>;

export interface CharacterPose {
  activity?: PetActivity | null;
  mood: Mood;
  moving: boolean;
  speaking: boolean;
  reducedMotion: boolean;
  attention: Attention;
  motion?: PetMotion;
  preview?: { choice: CarePreview['choice']; strength: number };
}

export function createIdlePose() {
  let previous: CharacterPose['activity'];
  let start = 0;
  return (head: Object3D, state: CharacterPose, time: number) => {
    const activity = !state.reducedMotion && !state.moving && state.mood === 'idle' && !state.preview ? state.activity : null;
    if (activity !== previous) { start = time; previous = activity; }
    const t = time - start;
    const strength = Math.min(1, t * 2, Math.max(0, (5 - t) * 2));
    const stretch = activity === 'stretch' ? Math.sin(Math.min(1, t / 5) * Math.PI) ** 2 : 0;
    const groom = activity === 'groom' ? strength * (0.85 + Math.sin(t * 6) * 0.15) : 0;
    const peek = activity === 'peek' ? strength : 0;
    const dangle = activity === 'dangle' ? strength : 0;
    head.position.y -= stretch * 0.38 + groom * 0.27 + peek * 0.29;
    head.position.z += stretch * 0.32 + peek * 0.26;
    head.position.x += peek * Math.sin(t * 1.5) * 0.24;
    head.rotation.x += stretch * 0.21 + groom * 0.27 + peek * 0.56 + dangle * 0.15;
    head.rotation.z += groom * 0.2 + peek * 0.14;
    return { stretch, groom, dangle, swing: dangle * Math.sin(t * 4) };
  };
}

export function poseCareHead(head: Object3D, state: CharacterPose): void {
  if (!state.preview || state.reducedMotion || state.mood === 'sleeping') return;
  const { choice, strength } = state.preview;
  if (choice === 'feed') {
    head.position.y += strength * 0.085;
    head.position.z += strength * 0.11;
  } else if (choice === 'play') {
    head.position.z += strength * 0.18;
    head.rotation.x -= strength * 0.08;
  } else if (choice === 'pet') head.rotation.z += strength * 0.23;
  else if (choice === 'more') head.rotation.z -= strength * 0.16;
}

export interface PetModel {
  root: Object3D;
  pose(state: CharacterPose, elapsed: number, delta?: number): void;
  setAppearance(colors: PetAppearance): void;
  diagnostics(): { lookX: number; lookY: number; facing: number; color: string; accent: string; foodVisible: boolean; homeVisible: boolean };
  dispose(): void;
}

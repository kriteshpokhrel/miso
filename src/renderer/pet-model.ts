import type { Object3D } from 'three';
import type { Attention, CarePreview, CoatColors, Mood, PetMotion } from '../shared/contracts.js';

export interface CharacterPose {
  mood: Mood;
  moving: boolean;
  speaking: boolean;
  reducedMotion: boolean;
  attention: Attention;
  motion?: PetMotion;
  preview?: { choice: CarePreview['choice']; strength: number };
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
  setAppearance(colors: CoatColors): void;
  diagnostics(): { lookX: number; lookY: number; facing: number; color: string; accent: string; foodVisible: boolean; homeVisible: boolean };
  dispose(): void;
}

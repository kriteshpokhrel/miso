import type { Object3D } from 'three';
import type { Attention, CarePreview, CoatColors, Mood, PetActivity, PetMotion, Settings } from '../shared/contracts.js';
import type { SpeciesId } from '../shared/species.js';

export type PetAppearance = CoatColors & Partial<Pick<Settings, 'hat' | 'scarf' | 'glasses' | 'backpack' | 'seasonal'>>;

export interface CharacterPose {
  keepsBall?: boolean;
  personality?: Settings['personality'];
  quiet?: boolean;
  sceneTime?: number;
  prop?: 'bamboo' | 'bubble' | 'offer' | 'retrieve' | 'catch';
  activity?: PetActivity | null;
  mood: Mood;
  moving: boolean;
  speaking: boolean;
  reducedMotion: boolean;
  attention: Attention;
  motion?: PetMotion;
  preview?: { choice: CarePreview['choice']; strength: number };
}

export function createStoryPose(species: SpeciesId) {
  let previous: CharacterPose['activity'];
  let started = 0;
  return (state: CharacterPose, time: number): CharacterPose => {
    const active = !state.reducedMotion && !state.preview && !state.quiet &&
      (state.mood === 'idle' || state.mood === 'hungry' || state.mood === 'walking' || state.mood === 'playing');
    const activity = active ? state.activity : null;
    if (activity !== previous) { previous = activity; started = time; }
    if (!activity) return state.activity ? { ...state, activity: null } : state;
    const t = time - started;
    const pose: CharacterPose = { ...state, activity: null, sceneTime: t };
    const look = (x: number, y: number) => { pose.attention = { x, y, nearby: true }; };
    if (activity === 'retrieve' || activity === 'catch') {
      pose.prop = activity;
      pose.mood = activity === 'retrieve' ? 'walking' : 'playing';
      if (activity === 'catch') look(species === 'octopus' ? Math.sin(t * 4) : species === 'cat' ? Math.tanh((t - 1.3) * 4) : 0, 0.86);
    } else if (activity === 'nest') {
      if (t < 2.3) look(Math.sin(t * 3), 0.82);
      else pose.mood = t < 4 ? 'yawning' : 'sleeping';
    } else if (activity === 'invite' || (activity === 'story' && species === 'dog')) {
      pose.prop = 'offer';
      if (t < 1.6) { pose.activity = 'stretch'; look(-0.75, 0.9); }
      else if (t < 5.2) look(0, -0.35);
      else pose.mood = activity === 'invite' ? 'relaxing' : 'sleeping';
    } else if (activity === 'story') {
      if (species === 'cat') {
        pose.activity = t < 2.6 ? 'watch' : t < 4.1 ? 'stretch' : 'groom';
        if (t >= 2.6 && t < 4.1) look(0.58, 0.9);
      } else if (species === 'panda') {
        pose.prop = 'bamboo';
        look(Math.sin(t * 3) * 0.36, t < 5.4 ? 0.15 : 0.8);
        if (t > 6) pose.activity = 'stretch';
      } else {
        pose.prop = 'bubble';
        look(Math.cos(t * 1.4) * 0.72, t < 3 ? -0.45 : 0.2);
        if (t > 6) pose.activity = 'sneeze';
      }
    } else return state;
    return pose;
  };
}

export function createIdlePose(flutter: (time: number, strength: number) => void) {
  let previous: CharacterPose['activity'];
  let start = 0;
  return (head: Object3D, state: CharacterPose, time: number) => {
    const activity = !state.reducedMotion && !state.moving && (state.mood === 'idle' || state.mood === 'hungry') && !state.preview ? state.activity : null;
    if (activity !== previous) { start = time; previous = activity; }
    const t = time - start;
    if (state.personality === 'affectionate' && state.attention.nearby && !state.reducedMotion &&
      !state.moving && !state.preview && !state.quiet && !state.activity && !state.prop && state.mood === 'idle') {
      head.position.x += state.attention.x * 0.12;
      head.rotation.z -= state.attention.x * 0.16;
    }
    const strength = Math.min(1, t * 2, Math.max(0, (5 - t) * 2));
    const pounce = activity === 'stretch' && state.sceneTime !== undefined && !state.prop;
    const stretch = activity === 'stretch' ? Math.sin(Math.min(1, t / (pounce ? 1.5 : 5)) * Math.PI) ** 2 : 0;
    if (pounce) {
      head.position.x += stretch * 0.14;
      head.position.z += stretch * 0.2;
    }
    const groom = activity === 'groom' ? strength * (0.85 + Math.sin(t * 6) * 0.15) : 0;
    const peek = activity === 'peek' ? strength : 0;
    const dangle = activity === 'dangle' ? strength : 0;
    flutter(t, activity === 'watch' ? strength : 0);
    if (activity === 'watch') {
      const gaze = strength * Math.sin(t * 1.55);
      head.rotation.y += gaze * 0.44;
      head.rotation.z -= gaze * 0.19;
      head.rotation.x -= strength * (0.18 + 0.12 * Math.cos(t * 3));
    }
    if (activity === 'sneeze') {
      const inhale = Math.sin(Math.min(1, t / 2.2) * Math.PI) ** 2;
      const sneeze = Math.exp(-(((t - 2.23) / 0.18) ** 2));
      head.rotation.x += 0.52 * sneeze - 0.23 * inhale;
      head.position.y -= 0.26 * sneeze;
      head.rotation.z += Math.sin(t * 15) * Math.exp(-(((t - 2.85) / 0.42) ** 2)) * 0.14;
    }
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

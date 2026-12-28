import { DEFAULT_SPECIES, type SpeciesId } from './species.js';
import type { CareChoice } from './pet-ui.js';

export type Mood = 'idle' | 'walking' | 'hungry' | 'eating' | 'playing' | 'purring' | 'sleeping' | 'relaxing' | 'yawning' | 'home' | 'mimicking' | 'irritated';
export type CareAction = 'feed' | 'pet' | 'play';
export type CommentFrequency = 'off' | 'quiet' | 'balanced' | 'chatty';
export type CoatPattern = 'single' | 'dual';
export type MotionLevel = 'still' | 'gentle' | 'lively';
export type Personality = 'playful' | 'sleepy' | 'independent' | 'affectionate' | 'balanced';
export type PetActivity = 'stretch' | 'groom' | 'peek' | 'dangle' | 'watch' | 'sneeze'
  | 'story' | 'nest' | 'invite' | 'welcome' | 'retrieve' | 'catch' | 'intercept';

export function isPetName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 20
    && !/[<>\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(value);
}
export interface PetMotion {
  state: 'idle' | 'walking' | 'hopping' | 'falling' | 'dragging' | 'home-arriving' | 'home-entering' | 'home-leaving';
  direction: -1 | 1;
  speed: number;
  progress: number;
  topInset?: number;
}
export const IDLE_MOTION: Readonly<PetMotion> = Object.freeze({ state: 'idle', direction: 1, speed: 0, progress: 0 });
export interface CoatColors {
  coatPattern: CoatPattern;
  coatColor: string;
  accentColor: string;
}

export interface PetState {
  keepsBall?: boolean;
  species: SpeciesId;
  hunger: number;
  energy: number;
  mood: Mood;
  atHome: boolean;
  manualSleep: boolean;
  lastTickAt: number;
  lastInteractionAt: number;
  lastCommentAt: number;
  reactionUntil: number;
  disturbance: number;
  lastDisturbedAt: number;
  activeTimeMs: number;
  lastBreakReminderAt: number;
}

export interface Settings extends CoatColors {
  petSpecies: SpeciesId;
  petNames: Record<SpeciesId, string>;
  personality: Personality;
  hat: boolean;
  scarf: boolean;
  glasses: boolean;
  backpack: boolean;
  seasonal: boolean;
  buddy: boolean;
  buddySpecies: SpeciesId | 'auto';
  batterySaver: boolean;
  launchAtLogin: boolean;
  commentFrequency: CommentFrequency;
  allowedApps: string[];
  aiEnabled: boolean;
  motionLevel: MotionLevel;
  followWindow: boolean;
  stayPut: boolean;
  alwaysShowCareLabels: boolean;
  petSize: number;
  breakReminders: boolean;
}

export type ModelPhase = 'not-installed' | 'downloading' | 'ready' | 'loading' | 'error';
export interface ModelStatus {
  phase: ModelPhase;
  downloadedBytes: number;
  totalBytes: number;
  error?: string;
}
export interface ModelInfo {
  id: string;
  name: string;
  sizeBytes: number;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  resourceNote: string;
}

export interface Snapshot {
  pet: PetState;
  settings: Settings;
  model: ModelStatus;
  modelInfo: ModelInfo;
  comment: string | null;
  error: string | null;
  platform: string;
  packaged: boolean;
  moving: boolean;
  careMenuOpen: boolean;
  careBelow: boolean;
  careKeyboard: boolean;
  speechBelow: boolean;
  speechAnchor: number;
  attention: Attention;
  motion: PetMotion;
  systemReducedMotion: boolean;
  windowFollowing: string;
  appCommentsUnavailable: boolean;
  onBattery: boolean;
  focusUntil: number;
  activity: PetActivity | null;
}

export interface Attention {
  x: number;
  y: number;
  nearby: boolean;
}

export interface CarePreview {
  choice: CareChoice;
  attention: Attention;
}

export interface MisoApi {
  getSnapshot(): Promise<Snapshot>;
  care(action: CareAction): Promise<Snapshot>;
  setSleeping(asleep: boolean): Promise<Snapshot>;
  setCareMenuOpen(open: boolean, restoreFocus?: boolean): Promise<void>;
  previewCare(choice: CareChoice | null): Promise<void>;
  onCarePreview(listener: (preview: CarePreview | null) => void): () => void;
  setStayPut(stay: boolean): Promise<Snapshot>;
  setFollowing(follow: boolean): Promise<Snapshot>;
  goHome(): Promise<void>;
  restore(): Promise<void>;
  openSettings(): Promise<void>;
  updateSettings(settings: Settings): Promise<Snapshot>;
  setFocus(minutes: number): Promise<Snapshot>;
  downloadModel(consent: boolean): Promise<void>;
  cancelModelDownload(): Promise<void>;
  removeModel(): Promise<void>;
  startDrag(throwBall?: boolean): Promise<void>;
  dragPet(): Promise<void>;
  endDrag(cancelThrow?: boolean): Promise<void>;
  onSnapshot(listener: (snapshot: Snapshot) => void): () => void;
  onAttention(listener: (attention: Attention) => void): () => void;
  onMotion(listener: (motion: PetMotion) => void): () => void;
}

export const DEFAULT_SETTINGS: Settings = {
  petSpecies: DEFAULT_SPECIES,
  petNames: { cat: 'Miso', dog: 'Miso', panda: 'Miso', octopus: 'Miso' },
  personality: 'balanced',
  hat: false,
  scarf: false,
  glasses: false,
  backpack: false,
  seasonal: false,
  buddy: false,
  buddySpecies: 'auto',
  batterySaver: true,
  launchAtLogin: true,
  commentFrequency: 'quiet',
  allowedApps: [],
  aiEnabled: false,
  motionLevel: 'gentle',
  followWindow: true,
  stayPut: false,
  alwaysShowCareLabels: false,
  petSize: 1,
  breakReminders: true,
  coatPattern: 'dual',
  coatColor: '#bda6df',
  accentColor: '#fff0d9',
};

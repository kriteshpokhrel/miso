import type { CareAction, PetState, Settings } from '../shared/contracts.js';
import { DEFAULT_SETTINGS, isPetName } from '../shared/contracts.js';
import { DEFAULT_SPECIES, isSpeciesId } from '../shared/species.js';
import { CARE_PRIMARY, CARE_SECONDARY, type CareChoice } from '../shared/pet-ui.js';

const APP_NAME = /^[a-zA-Z0-9][a-zA-Z0-9 ._()+-]{0,79}$/;

interface IpcSender {
  isDestroyed(): boolean;
  readonly mainFrame: object;
}

interface IpcOwner {
  isDestroyed(): boolean;
  readonly webContents: IpcSender;
}

export function validateIpcSender(
  event: { readonly sender: IpcSender; readonly senderFrame: object | null },
  owners: readonly (IpcOwner | null)[],
  shuttingDown: boolean,
): void {
  const sender = event.sender;
  if (shuttingDown || sender.isDestroyed()) throw new Error('The requesting window is closed or Miso is shutting down.');
  if (!owners.some(owner => owner && !owner.isDestroyed() && owner.webContents === sender)
    || !event.senderFrame || event.senderFrame !== sender.mainFrame) throw new Error('Untrusted request.');
}

export function normalizeAppName(value: string): string {
  return value.trim().toLowerCase();
}

function validatePetNames(value: unknown): Settings['petNames'] {
  const names = { ...DEFAULT_SETTINGS.petNames };
  if (value === undefined) return names;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid pet names.');
  for (const [species, name] of Object.entries(value)) {
    if (!isSpeciesId(species) || !isPetName(name)) throw new Error('Use a plain-text name of 1 to 20 characters for each pet.');
    names[species] = name.trim();
  }
  return names;
}

export function validateSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) throw new Error('Settings must be an object.');
  const candidate = value as Record<string, unknown>;
  const personality = candidate.personality === undefined ? DEFAULT_SETTINGS.personality : candidate.personality;
  if (personality !== 'balanced' && personality !== 'playful' && personality !== 'sleepy'
    && personality !== 'independent' && personality !== 'affectionate') throw new Error('Choose a listed personality.');
  function flag(key: 'hat' | 'scarf' | 'glasses' | 'backpack' | 'seasonal' | 'buddy' | 'batterySaver'): boolean {
    const setting = candidate[key];
    if (setting === undefined) return DEFAULT_SETTINGS[key];
    if (typeof setting !== 'boolean') throw new Error(`Invalid setting: ${key}.`);
    return setting;
  }
  const petSize = candidate.petSize === undefined ? 1 : candidate.petSize;
  const breakReminders = candidate.breakReminders === undefined ? true : candidate.breakReminders;
  const petSpecies = candidate.petSpecies === undefined ? DEFAULT_SPECIES : candidate.petSpecies;
  const buddySpecies = candidate.buddySpecies === undefined ? 'auto' : candidate.buddySpecies;
  if (buddySpecies !== 'auto' && !isSpeciesId(buddySpecies)) throw new Error('Choose a supported buddy.');
  const motionLevel = candidate.motionLevel === undefined
    ? candidate.reducedMotion === true ? 'still' : 'gentle' : candidate.motionLevel;
  const followWindow = candidate.followWindow === undefined ? true : candidate.followWindow;
  const stayPut = candidate.stayPut === undefined ? false : candidate.stayPut;
  const alwaysShowCareLabels = candidate.alwaysShowCareLabels === undefined ? false : candidate.alwaysShowCareLabels;
  const coatPattern = candidate.coatPattern === undefined ? DEFAULT_SETTINGS.coatPattern : candidate.coatPattern;
  const coatColor = candidate.coatColor === undefined ? DEFAULT_SETTINGS.coatColor : candidate.coatColor;
  const accentColor = candidate.accentColor === undefined ? DEFAULT_SETTINGS.accentColor : candidate.accentColor;
  if ((coatPattern !== 'single' && coatPattern !== 'dual') || typeof coatColor !== 'string'
    || typeof accentColor !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(coatColor) || !/^#[a-fA-F0-9]{6}$/.test(accentColor)) {
    throw new Error('Choose single or dual tone and six-digit hex colors for Miso’s coat.');
  }
  if (!isSpeciesId(petSpecies) || typeof candidate.launchAtLogin !== 'boolean' || typeof candidate.aiEnabled !== 'boolean'
    || (motionLevel !== 'still' && motionLevel !== 'gentle' && motionLevel !== 'lively')
    || (candidate.motionLevel === undefined && candidate.reducedMotion !== undefined && typeof candidate.reducedMotion !== 'boolean')
    || typeof followWindow !== 'boolean' || typeof stayPut !== 'boolean' || typeof alwaysShowCareLabels !== 'boolean'
    || !['off', 'quiet', 'balanced', 'chatty'].includes(String(candidate.commentFrequency))
    || !Array.isArray(candidate.allowedApps) || candidate.allowedApps.length > 30
    || typeof petSize !== 'number' || !Number.isFinite(petSize) || petSize < 0.5 || petSize > 1.5
    || typeof breakReminders !== 'boolean') {
    throw new Error('Invalid settings. Check the comment frequency and application list (maximum 30).');
  }
  const apps: string[] = [];
  for (const value of candidate.allowedApps) {
    if (typeof value !== 'string' || !APP_NAME.test(value.trim())) {
      throw new Error('Use application names only, up to 80 characters, without paths or special symbols.');
    }
    apps.push(normalizeAppName(value));
  }
  return {
    petSpecies,
    petNames: validatePetNames(candidate.petNames),
    personality,
    hat: flag('hat'),
    scarf: flag('scarf'),
    glasses: flag('glasses'),
    backpack: flag('backpack'),
    seasonal: flag('seasonal'),
    buddy: flag('buddy'),
    buddySpecies,
    batterySaver: flag('batterySaver'),
    launchAtLogin: candidate.launchAtLogin,
    aiEnabled: candidate.aiEnabled,
    motionLevel,
    followWindow,
    stayPut,
    alwaysShowCareLabels,
    commentFrequency: candidate.commentFrequency as Settings['commentFrequency'],
    allowedApps: [...new Set(apps)],
    petSize,
    breakReminders,
    coatPattern,
    coatColor: coatColor.toLowerCase(),
    accentColor: accentColor.toLowerCase(),
  };
}

export function validatePreview(value: unknown): CareChoice | null {
  if (value === null) return null;
  const choice = [...CARE_PRIMARY, ...CARE_SECONDARY].find(action => action === value);
  if (!choice) throw new Error('Unknown care preview.');
  return choice;
}

export function validateCare(value: unknown): CareAction {
  if (value !== 'feed' && value !== 'pet' && value !== 'play') throw new Error('Unknown care action.');
  return value;
}

export function validatePet(value: unknown): PetState {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid saved pet.');
  const pet = value as Record<string, unknown>;
  const moods = ['idle', 'walking', 'hungry', 'eating', 'playing', 'purring', 'sleeping', 'relaxing', 'yawning', 'home', 'mimicking', 'irritated'];
  if (!isSpeciesId(pet.species) || typeof pet.atHome !== 'boolean' || !moods.includes(String(pet.mood))) {
    throw new Error('Invalid saved pet identity.');
  }
  for (const key of ['hunger', 'energy', 'lastTickAt', 'lastInteractionAt', 'lastCommentAt', 'reactionUntil']) {
    if (typeof pet[key] !== 'number' || !Number.isFinite(pet[key]) || pet[key] < 0) {
      throw new Error('Invalid saved pet state.');
    }
  }
  if ((pet.hunger as number) > 100 || (pet.energy as number) > 100) throw new Error('Invalid saved needs.');
  if (pet.manualSleep !== undefined && typeof pet.manualSleep !== 'boolean') throw new Error('Invalid saved sleep preference.');
  if (pet.keepsBall !== undefined && typeof pet.keepsBall !== 'boolean') throw new Error('Invalid saved toy preference.');
  const additions: Record<string, number> = {};
  for (const key of ['disturbance', 'lastDisturbedAt', 'activeTimeMs', 'lastBreakReminderAt']) {
    const number = pet[key] === undefined ? 0 : pet[key];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < 0
      || (key === 'disturbance' && number > 100)) throw new Error('Invalid saved companion state.');
    additions[key] = number;
  }
  return {
    species: pet.species,
    ...(pet.keepsBall && { keepsBall: true }),
    atHome: pet.atHome,
    manualSleep: pet.manualSleep === true,
    mood: pet.mood as PetState['mood'],
    hunger: pet.hunger as number,
    energy: pet.energy as number,
    lastTickAt: pet.lastTickAt as number,
    lastInteractionAt: pet.lastInteractionAt as number,
    lastCommentAt: pet.lastCommentAt as number,
    reactionUntil: pet.reactionUntil as number,
    disturbance: additions.disturbance!,
    lastDisturbedAt: additions.lastDisturbedAt!,
    activeTimeMs: additions.activeTimeMs!,
    lastBreakReminderAt: additions.lastBreakReminderAt!,
  };
}

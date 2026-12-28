import type { PetActivity, Settings } from '../shared/contracts.js';
import type { Rect } from './motion.js';

export const temperaments = {
  balanced: { interval: 1, idle: 1, rest: 0.4 },
  playful: { interval: 0.6, idle: 0.75, rest: 0.15 },
  sleepy: { interval: 1.8, idle: 0.8, rest: 0.78 },
  independent: { interval: 1.3, idle: 1.45, rest: 0.45 },
  affectionate: { interval: 0.9, idle: 0.7, rest: 0.25 },
} satisfies Record<Settings['personality'], { interval: number; idle: number; rest: number }>;

export type IdleChoice = Exclude<PetActivity, 'welcome' | 'retrieve' | 'catch' | 'intercept'> | 'rest' | 'play' | 'purr';

export function nextScene(personality: Settings['personality'], perched: boolean, hungry: boolean,
  recent: readonly IdleChoice[], roll: number): IdleChoice {
  const signature = { playful: 'invite', sleepy: 'nest', independent: 'groom', affectionate: 'purr', balanced: 'story' } as const;
  const preferred = roll < 0.24 ? 'story' : roll < 0.43 ? signature[personality]
    : chooseActivity(personality, perched, (roll - 0.43) / 0.57);
  const options: IdleChoice[] = [preferred, 'story', signature[personality], 'watch', 'stretch', 'groom', 'sneeze'];
  return options.find(choice => !recent.includes(choice) && !(hungry && ['rest', 'play', 'purr', 'nest'].includes(choice))) ?? 'watch';
}

export function chooseActivity(personality: Settings['personality'], perched: boolean, random: number) {
  if (perched && random < 0.6) return random < 0.3 ? 'peek' : 'dangle';
  const roll = perched ? (random - 0.6) / 0.4 : random;
  if (roll < temperaments[personality].rest) return 'rest';
  if (personality === 'affectionate' && roll < 0.65) return 'purr';
  if (personality === 'playful' && roll < 0.55) return 'play';
  if (roll > 0.78 && roll < 0.89) return 'watch';
  if (roll >= 0.89 && roll < 0.94) return 'sneeze';
  return roll < (1 + temperaments[personality].rest) / 2 ? 'stretch' : 'groom';
}

export function focusDeadline(minutes: unknown, now: number): number {
  if (minutes !== 0 && minutes !== 25 && minutes !== 50) throw new Error('Choose a 25 or 50 minute session, or end focus.');
  return minutes === 0 ? 0 : now + minutes * 60_000;
}

export const BALL_RADIUS = 18;

export function ballFlight(from: { x: number; y: number }, targetX: number, area: Rect, size: number, elapsed: number, lift = 0) {
  const destination = Math.max(area.x, Math.min(area.x + Math.max(0, area.width - size), targetX - size / 2));
  const end = destination + size / 2;
  const floor = area.y + area.height - size * 0.04 - BALL_RADIUS;
  const top = area.y + BALL_RADIUS;
  const start = Math.min(floor, Math.max(top, from.y));
  const distance = Math.abs(end - from.x);
  const arc = Math.min(start - top, 30 + distance * 0.16 + Math.max(0, Math.min(140, lift)));
  const drop = floor - start;
  const duration = 340 + Math.min(600, Math.sqrt(drop + arc) * 20);
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const travel = Math.max(0, Math.min(1, elapsed / (duration + 600)));
  const x = end + (from.x - end) * (1 - travel) ** 2;
  const bounce = (delay: number, length: number) => {
    const p = Math.max(0, Math.min(1, (elapsed - duration - delay) / length));
    return 4 * p * (1 - p);
  };
  const rebound = Math.min(76, 12 + (arc + drop) * 0.19);
  const y = start + drop * t * t - 4 * arc * t * (1 - t)
    - rebound * (bounce(0, 340) + 0.3 * bounce(340, 200));
  return { destination, x, y: Math.max(top, y), landed: travel === 1 };
}

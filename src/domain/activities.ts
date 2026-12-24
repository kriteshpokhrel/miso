import type { Settings } from '../shared/contracts.js';
import type { Rect } from './motion.js';

export const temperaments = {
  balanced: { interval: 1, idle: 1, rest: 0.4 },
  playful: { interval: 0.6, idle: 0.75, rest: 0.15 },
  sleepy: { interval: 1.8, idle: 0.8, rest: 0.78 },
  independent: { interval: 1.3, idle: 1.45, rest: 0.45 },
  affectionate: { interval: 0.9, idle: 0.7, rest: 0.25 },
} satisfies Record<Settings['personality'], { interval: number; idle: number; rest: number }>;

export function chooseActivity(personality: Settings['personality'], perched: boolean, random: number) {
  if (perched && random < 0.6) return random < 0.3 ? 'peek' : 'dangle';
  const roll = perched ? (random - 0.6) / 0.4 : random;
  if (roll < temperaments[personality].rest) return 'rest';
  if (personality === 'affectionate' && roll < 0.65) return 'purr';
  if (personality === 'playful' && roll < 0.55) return 'play';
  return roll < (1 + temperaments[personality].rest) / 2 ? 'stretch' : 'groom';
}

export function focusDeadline(minutes: unknown, now: number): number {
  if (minutes !== 0 && minutes !== 25 && minutes !== 50) throw new Error('Choose a 25 or 50 minute session, or end focus.');
  return minutes === 0 ? 0 : now + minutes * 60_000;
}

export function ballFlight(from: { x: number; y: number }, targetX: number, area: Rect, size: number, elapsed: number) {
  const t = Math.min(1, Math.max(0, elapsed / 950));
  const destination = Math.max(area.x, Math.min(area.x + area.width - size, targetX - size / 2));
  const floor = area.y + area.height - size * 0.04 - 16;
  const bounce = 95 * Math.abs(Math.sin(t * 3 * Math.PI)) * (1 - t);
  return { destination, x: from.x + (destination + size / 2 - from.x) * (1 - (1 - t) ** 2),
    y: Math.max(area.y + 16, from.y + (floor - from.y) * t - bounce) };
}

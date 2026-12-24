export const CARE_WIDTH = 430;
export const CARE_HEIGHT = 270;
export const CARE_PRIMARY = ['sleep', 'feed', 'play', 'pet', 'more'] as const;
export const CARE_SECONDARY = ['stay', 'follow', 'home', 'settings', 'back'] as const;
export type CareChoice = typeof CARE_PRIMARY[number] | typeof CARE_SECONDARY[number];
export const CARE_TRANSITION_MS = 220;
export const SPEECH_WIDTH = 280;
export const SPEECH_HEIGHT = 124;
export interface UiRect { x: number; y: number; width: number; height: number }

export function careOrbit(index: number, width = CARE_WIDTH, below = false, height = CARE_HEIGHT, size = 1): { x: number; y: number } {
  const radius = Math.max(1, Math.min(width / 2 - 38, 128 + 40 * size));
  const rise = Math.max(0, Math.min(height - 106, radius * 0.72, 38 + 80 * size));
  const offset = index - 2;
  // Solve for the inner x where both adjacent chords have the same length.
  const innerY = rise * 0.28;
  const innerX = radius / 2 + rise * (rise - 2 * innerY) / (2 * radius);
  const outer = Math.abs(offset) === 2;
  const drop = outer ? rise : offset === 0 ? 0 : innerY;
  return { x: width / 2 + Math.sign(offset) * (outer ? radius : innerX),
    y: 44 + (below ? rise - drop : drop) };
}

export function petUiBounds(pet: UiRect, area: UiRect, size: number, topInset: number) {
  const center = pet.x + pet.width / 2;
  const head = pet.y + topInset * size;
  const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(Math.max(min, max), value));
  const place = (x: number, y: number, width: number, height: number): UiRect => {
    width = Math.min(width, area.width);
    height = Math.min(height, area.height);
    return { x: Math.round(clamp(x, area.x, area.x + area.width - width)),
      y: Math.round(clamp(y, area.y, area.y + area.height - height)), width, height };
  };
  const face = head + 96 * size;
  const width = Math.min(area.width, CARE_WIDTH);
  const end = careOrbit(0, width, false, Math.min(area.height, CARE_HEIGHT), size);
  const height = Math.min(area.height, Math.ceil(end.y + 66));
  const shift = Math.max(0, width / 2 - Math.min(center - area.x, area.x + area.width - center));
  const nearSide = width / 2 - end.x - shift < 40 + 100 * size;
  const above = nearSide ? 64 + 90 * size : Math.max(0, 64 + 90 * size - (end.y - 44));
  const below = nearSide ? 42 + 140 * size : Math.max(0, 42 + 140 * size - (end.y - 44));
  const careBelow = face - end.y - above < area.y && face < area.y + area.height / 2;
  const care = place(center - width / 2, face - (careBelow ? 44 - below : end.y + above), width, height);
  const belowY = pet.y + (topInset + 236) * size + 8;
  const speechBelow = head - SPEECH_HEIGHT - 6 < area.y
    || topInset < 63.99 && belowY + SPEECH_HEIGHT <= area.y + area.height;
  const speech = place(center - SPEECH_WIDTH / 2, speechBelow ? belowY : head - SPEECH_HEIGHT - 6, SPEECH_WIDTH, SPEECH_HEIGHT);
  return { care, careBelow, speech, speechBelow, speechAnchor: clamp(center - speech.x, 18, speech.width - 18) };
}

export function careDirection(choice: CareChoice, pet: UiRect, popup: UiRect, below: boolean, faceY: number, size = 1) {
  const index = [...CARE_PRIMARY, ...CARE_SECONDARY].indexOf(choice) % CARE_PRIMARY.length;
  const point = careOrbit(index, popup.width, below, popup.height, size);
  const dx = popup.x + point.x - pet.x - pet.width / 2;
  const dy = popup.y + point.y - faceY;
  const distance = Math.max(1, Math.hypot(dx, dy));
  return { x: dx / distance, y: dy / distance, nearby: true };
}

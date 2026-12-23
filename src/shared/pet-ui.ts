export const CARE_WIDTH = 430;
export const CARE_HEIGHT = 270;
export const CARE_CENTER_Y = 194;
export const CARE_PRIMARY = ['sleep', 'feed', 'play', 'pet', 'more'] as const;
export const CARE_SECONDARY = ['stay', 'follow', 'home', 'settings', 'back'] as const;
export type CareChoice = typeof CARE_PRIMARY[number] | typeof CARE_SECONDARY[number];
export const CARE_TRANSITION_MS = 220;
export const SPEECH_WIDTH = 280;
export const SPEECH_HEIGHT = 124;
export interface UiRect { x: number; y: number; width: number; height: number }

export function careOrbit(index: number, width = CARE_WIDTH, below = false, height = CARE_HEIGHT): { x: number; y: number } {
  const radius = width / 2 - (width < 360 ? 38 : 49);
  const offset = (index - 2) / 2;
  const span = Math.max(0, Math.min(CARE_CENTER_Y, height - 62) - 44);
  return { x: width / 2 + offset * radius, y: 44 + span * (below ? 1 - offset * offset : offset * offset) };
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
  const nearSide = Math.min(center - area.x, area.x + area.width - center) < 60 + 112 * size;
  const above = nearSide ? 64 + 90 * size : Math.max(0, 90 * size - 46);
  const below = nearSide ? 42 + 140 * size : Math.max(0, 140 * size - 66);
  const careBelow = face - CARE_CENTER_Y - above < area.y && face < area.y + area.height / 2;
  const care = place(center - CARE_WIDTH / 2, face - (careBelow ? 44 - below : CARE_CENTER_Y + above), CARE_WIDTH, CARE_HEIGHT);
  const belowY = pet.y + (topInset + 236) * size + 8;
  const speechBelow = head - SPEECH_HEIGHT - 6 < area.y
    || topInset < 63.99 && belowY + SPEECH_HEIGHT <= area.y + area.height;
  const speech = place(center - SPEECH_WIDTH / 2, speechBelow ? belowY : head - SPEECH_HEIGHT - 6, SPEECH_WIDTH, SPEECH_HEIGHT);
  return { care, careBelow, speech, speechBelow, speechAnchor: clamp(center - speech.x, 18, speech.width - 18) };
}

export function careDirection(choice: CareChoice, pet: UiRect, popup: UiRect, below: boolean, faceY: number) {
  const index = [...CARE_PRIMARY, ...CARE_SECONDARY].indexOf(choice) % CARE_PRIMARY.length;
  const point = careOrbit(index, popup.width, below, popup.height);
  const dx = popup.x + point.x - pet.x - pet.width / 2;
  const dy = popup.y + point.y - faceY;
  const distance = Math.max(1, Math.hypot(dx, dy));
  return { x: dx / distance, y: dy / distance, nearby: true };
}

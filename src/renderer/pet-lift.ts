import type { CharacterPose } from './pet-model.js';

/** Native travel owns height. The rig only follows through and settles on contact. */
export function createLift() {
  let carried = 0;
  let suspended = false;
  let sinceContact = 1;
  return (state: CharacterPose, delta: number) => {
    const dragging = state.motion?.state === 'dragging';
    const free = dragging || state.motion?.state === 'falling';
    const dt = Math.max(0, delta);
    if (state.reducedMotion) {
      carried = 0;
      suspended = false;
      sinceContact = 1;
    } else {
      carried += ((dragging ? 1 : 0) - carried) * (1 - Math.exp(-dt * 13));
      sinceContact = suspended && !free ? dt : sinceContact + dt;
      suspended = free;
    }
    const phase = Math.min(1, sinceContact / 0.32);
    return { carried, settle: free ? 0 : 1.3 * Math.sin(phase * Math.PI) * (1 - phase) };
  };
}

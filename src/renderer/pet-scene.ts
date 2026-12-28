import * as THREE from 'three';
import { createPetModel } from './pet-models.js';
import { buddyFor, createBuddy } from './pet-buddy.js';
import type { CharacterPose } from './pet-model.js';
import type { Attention, CarePreview, PetMotion, Snapshot } from '../shared/contracts.js';
import { IDLE_MOTION } from '../shared/contracts.js';
import { DEFAULT_SPECIES, type SpeciesId } from '../shared/species.js';

export function createPetScene(canvas: HTMLCanvasElement, onError: (message: string | null) => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.67, 1.67, 1.41, -1.41, 0.1, 30);
  camera.position.set(0, 2.65, 8);
  camera.lookAt(0, 1.38, 0);
  scene.add(new THREE.HemisphereLight('#fff6f0', '#b19cc9', 1.86));
  const key = new THREE.DirectionalLight('#ffedda', 2.65);
  key.position.set(-4, 6, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#d6d4ff', 3.1);
  fill.position.set(3, 3, -4);
  scene.add(fill);
  let species: SpeciesId = DEFAULT_SPECIES;
  let model = createPetModel(species);
  let buddy: ReturnType<typeof createBuddy> | undefined;
  scene.add(model.root);
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state: Snapshot | undefined;
  let attention: Attention = { x: 0, y: 0, nearby: false };
  let frame = 0;
  let previousTime = 0;
  let lost = false;
  let disposed = false;
  let active = true;
  let movement: PetMotion = { ...IDLE_MOTION };
  let preview: CarePreview | null = null;
  let previewStart = 0;
  let settleUntil = 0;
  const canAnimate = () => !state?.careMenuOpen || performance.now() < settleUntil;
  const reduced = (): boolean => Boolean(state && (state.settings.motionLevel === 'still' || state.systemReducedMotion || preference.matches));

  function render(time: number): void {
    if (!state || lost || disposed || !active) return;
    const delta = Math.min(0.1, previousTime ? (time - previousTime) / 1000 : 1 / 30);
    previousTime = time;
    try {
      const target = reduced() ? null : preview;
      const yawn = target?.choice === 'sleep' && state.pet.mood !== 'sleeping';
      const pose: CharacterPose = {
        activity: reduced() || state.careMenuOpen || state.focusUntil ||
          (movement.state !== 'idle' && !(movement.state === 'walking' && state.activity === 'retrieve')) ? null : state.activity ?? null,
        keepsBall: state.pet.keepsBall === true,
        personality: state.settings.personality,
        quiet: Boolean(state.focusUntil),
        mood: yawn ? 'yawning' : state.pet.mood, moving: movement.state === 'walking', speaking: Boolean(state.comment),
        reducedMotion: reduced(), attention: target?.attention ?? (state.careMenuOpen ? { x: 0, y: 0, nearby: false } : attention), motion: movement,
        ...(target && { preview: { choice: target.choice, strength: 1 - Math.exp(-(time - previewStart) / 95) } }),
      };
      if (buddy) buddy.pose(pose, time / 1000, delta, camera.right, state.careMenuOpen);
      else model.pose(pose, time / 1000, delta);
      renderer.render(scene, camera);
    } catch (reason) {
      lost = true;
      canvas.dataset.ready = 'false';
      console.error('Miso 3D frame failed:', reason);
      onError('Miso could not draw its 3D scene. Restart Miso and check your graphics driver.');
      return;
    }
    canvas.dataset.ready = 'true';
    canvas.dataset.carePreview = preview?.choice ?? '';
    canvas.dataset.species = species;
    canvas.dataset.buddy = buddy?.species ?? '';
    const diagnostics = model.diagnostics();
    canvas.dataset.lookX = diagnostics.lookX.toFixed(3);
    canvas.dataset.lookY = diagnostics.lookY.toFixed(3);
    canvas.dataset.expression = state.pet.mood;
    canvas.dataset.coatColor = diagnostics.color;
    canvas.dataset.accentColor = diagnostics.accent;
    canvas.dataset.motion = movement.state;
    canvas.dataset.house = String(diagnostics.homeVisible);
    canvas.dataset.eating = String(diagnostics.foodVisible);
    canvas.dataset.facing = diagnostics.facing.toFixed(3);
  }
  function animate(time: number): void {
    frame = 0;
    if (disposed || lost || document.hidden || !state || !active) return;
    const fps = state.onBattery && state.settings.batterySaver ? 15 : 30;
    if (time - previousTime >= 1000 / fps) render(time);
    if (!reduced() && canAnimate()) frame = requestAnimationFrame(animate);
  }
  function refresh(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    if (!document.hidden && !lost && !disposed && active) {
      render(performance.now());
      if (state && !reduced() && canAnimate()) frame = requestAnimationFrame(animate);
    }
  }
  function resize(): void {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    camera.left = -1.41 * canvas.clientWidth / canvas.clientHeight;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    refresh();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', refresh);
  preference.addEventListener('change', refresh);
  const contextLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    if (frame) cancelAnimationFrame(frame);
    canvas.dataset.ready = 'false';
    onError('Miso lost its 3D graphics context. Waiting for the graphics driver to restore it.');
  };
  const contextRestored = (): void => {
    lost = false;
    onError(null);
    resize();
  };
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', contextRestored);
  resize();
  return {
    update(next: Snapshot): void {
      if (disposed) return;
      const wasReduced = reduced();
      const wasHome = state?.pet.atHome;
      const wasOpen = state?.careMenuOpen;
      state = next;
      if (!next.careMenuOpen || reduced()) {
        preview = null;
        settleUntil = 0;
      }
      const partner = next.settings.buddy ? buddyFor(next.pet.species, next.settings.buddySpecies) : undefined;
      const changed = species !== next.pet.species || buddy?.species !== partner;
      if (changed) {
        buddy?.dispose();
        buddy = undefined;
      }
      if (species !== next.pet.species) {
        const replacement = createPetModel(next.pet.species);
        scene.remove(model.root);
        model.dispose();
        model = replacement;
        species = next.pet.species;
        scene.add(model.root);
      }
      if (partner && !buddy) buddy = createBuddy(scene, model, species, partner);
      movement = next.motion;
      model.setAppearance(next.settings);
      attention = next.attention;
      if (changed || (!frame && !next.careMenuOpen) || wasOpen !== next.careMenuOpen || wasReduced !== reduced() || wasHome !== next.pet.atHome) refresh();
    },
    preview(next: CarePreview | null): void {
      if (!state?.careMenuOpen || reduced() || disposed) return;
      preview = next;
      previewStart = performance.now();
      settleUntil = previewStart + (next?.choice === 'sleep' ? 1700 : 650);
      if (!frame) frame = requestAnimationFrame(animate);
    },
    look(next: Attention): void { attention = next; },
    move(next: PetMotion): void { movement = next; },
    setActive(next: boolean): void {
      if (active === next) return;
      active = next;
      refresh();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      preference.removeEventListener('change', refresh);
      canvas.removeEventListener('webglcontextlost', contextLost);
      canvas.removeEventListener('webglcontextrestored', contextRestored);
      buddy?.dispose();
      model.dispose();
      renderer.dispose();
    },
  };
}

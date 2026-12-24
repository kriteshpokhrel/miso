import { Group, MathUtils, type Scene } from 'three';
import { IDLE_MOTION } from '../shared/contracts.js';
import type { SpeciesId } from '../shared/species.js';
import { COAT_PALETTES } from './coats.js';
import type { CharacterPose, PetModel } from './pet-model.js';
import { createPetModel } from './pet-models.js';

const partners: Record<SpeciesId, SpeciesId> = {
  cat: 'dog', dog: 'cat', panda: 'octopus', octopus: 'panda',
};

export function buddyFor(species: SpeciesId, choice: SpeciesId | 'auto'): SpeciesId {
  return choice === 'auto' ? partners[species] : choice;
}

export function createBuddy(scene: Scene, primary: PetModel, species: SpeciesId, partner = partners[species]) {
  const buddy = createPetModel(partner);
  const peach = COAT_PALETTES.find(palette => palette.id === 'peach');
  if (peach && (partner !== 'cat' || species === 'cat')) buddy.setAppearance({ ...peach, coatPattern: 'dual' });
  const left = new Group();
  const right = new Group();
  left.add(primary.root);
  right.add(buddy.root);
  scene.add(left, right);
  const cottage = primary.root.getObjectByName('home')!;
  const spareCottage = buddy.root.getObjectByName('home')!;
  let greeting = 0;

  function pose(state: CharacterPose, time: number, delta: number, halfWidth: number, careOpen: boolean) {
    const motion = state.motion ?? IDLE_MOTION;
    const home = motion.state.startsWith('home-');
    // The Home canvas widens for the cottage, not for the pets.
    const scale = Math.min(0.58, halfWidth / (home ? 4.75 : 2.9));
    const spacing = 1.26;
    const canGreet = motion.state === 'idle' && !careOpen && !state.activity && !state.attention.nearby
      && (state.mood === 'idle' || state.mood === 'playing' || state.mood === 'purring');
    const beat = time % 14;
    const together = canGreet && (state.mood !== 'idle' || beat < 3.6);
    greeting = state.reducedMotion || motion.state !== 'idle' || careOpen ? 0 : MathUtils.lerp(greeting, together ? 1 : 0, 1 - Math.exp(-delta * 7));
    const turn = (side: number) => ({
      ...state,
      attention: together && !state.reducedMotion ? { x: side, y: 0, nearby: true } : state.attention,
      motion: motion.state === 'walking' ? { ...motion, speed: motion.speed / scale } : motion,
    });
    const first = turn(1);
    const second = { ...turn(-1), speaking: false, activity: null };
    // The right pet reaches the door first; the left follows into the same cottage.
    const entering = motion.state === 'home-entering';
    if (entering) second.motion = { ...motion, progress: Math.min(1, motion.progress * 1.65) };
    primary.pose(first, time, delta);
    buddy.pose(second, time + 0.46, delta);
    spareCottage.visible = false;
    const follow = entering ? Math.min(1, motion.progress / 0.55) : motion.state === 'home-leaving' ? 1 : 0;
    if (home) {
      cottage.position.x += 2 * spacing * (1 - follow) / primary.root.scale.x;
      if (motion.state === 'home-arriving') cottage.position.x += (1 - motion.progress) ** 2 * 1.4;
      if (motion.state === 'home-leaving') cottage.position.x += motion.progress ** 2 * 1.4;
    }
    // A small bow, then its answer. Scale about the floor so paws stay planted.
    const bow = (t: number) => greeting * Math.max(0, Math.sin(t * 3.6)) ** 4;
    // Alternate the leader. The partner watches, then mirrors the little leap.
    const leader = Math.floor(time / 14) % 2 === 0 ? 1 : -1;
    const place = (group: Group, side: number, amount: number) => {
      const phase = MathUtils.clamp((beat - (side === leader ? 1.1 : 1.9)) / 0.58, 0, 1);
      const hop = greeting * Math.sin(Math.PI * phase) ** 2;
      group.rotation.y = side * greeting * 0.23;
      group.rotation.z = -side * (amount * 0.065 + hop * 0.09);
      group.scale.set(scale, scale * (1 - amount * 0.075), scale);
      group.position.set(-side * (spacing - hop * 0.13) * scale, hop * 0.32 * scale, 0);
    };
    place(left, 1, bow(time));
    place(right, -1, bow(time - 0.46));
    left.position.x += 2 * spacing * scale * follow;
  }

  return {
    species: partner, pose,
    dispose() {
      scene.remove(left, right);
      scene.add(primary.root);
      buddy.dispose();
    },
  };
}

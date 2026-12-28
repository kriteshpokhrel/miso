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
  const firstBall = primary.root.getObjectByName('ball')!;
  const secondBall = buddy.root.getObjectByName('ball')!;
  // Borrow the primary toy's mesh and materials; the primary rig still owns them.
  const sharedBall = firstBall.clone();
  sharedBall.name = 'shared-ball';
  sharedBall.visible = false;
  scene.add(sharedBall);
  let greeting = 0;
  let soloTime = 0;
  let soloIndex = 0;
  const solos = ['nest', 'story', 'groom', 'invite', 'stretch'] as const;
  let welcomeStart: number | undefined;

  function pose(state: CharacterPose, time: number, delta: number, halfWidth: number, careOpen: boolean) {
    const motion = state.motion ?? IDLE_MOTION;
    const home = motion.state.startsWith('home-');
    // The Home canvas widens for the cottage, not for the pets.
    const scale = home ? Math.min(0.58, halfWidth / 4.75) : Math.min(0.62, halfWidth / 2.76);
    const spacing = 1.26;
    const free = motion.state === 'idle' && !careOpen && !state.quiet && !state.reducedMotion;
    const independent = free && (state.mood === 'idle' || state.mood === 'hungry')
      && (!state.attention.nearby || !!state.activity) && state.activity !== 'welcome'
      && state.activity !== 'catch' && state.activity !== 'intercept';
    if (independent) {
      soloTime += delta;
      if (soloTime >= 15 + soloIndex * 1.3) {
        soloTime = 0;
        soloIndex = (soloIndex + 1) % solos.length;
      }
    } else if (soloTime >= 5) {
      soloTime = 0;
      soloIndex = (soloIndex + 1) % solos.length;
    }
    const solo = independent && soloTime >= 5 && soloTime < 13.5 ? solos[soloIndex] : undefined;
    const canGreet = free && !solo && !state.activity && !state.attention.nearby
      && (state.mood === 'idle' || state.mood === 'playing' || state.mood === 'purring');
    const beat = time % 14;
    const round = Math.floor(time / 14);
    const rally = !careOpen && !state.quiet && !state.activity && motion.state === 'idle' && (state.mood === 'playing'
      || canGreet && !state.reducedMotion && round % 3 === 2 && beat < 6);
    const pass = state.reducedMotion ? 0 : Math.sin(time * 2.7);
    const together = rally || canGreet && (state.mood !== 'idle' || beat < 3.6);
    greeting = state.reducedMotion || motion.state !== 'idle' || careOpen ? 0 : MathUtils.lerp(greeting, together ? 1 : 0, 1 - Math.exp(-delta * 7));
    const turn = (side: number) => ({
      ...state,
      attention: rally && !state.reducedMotion ? { x: side * 0.65 + pass * 0.35, y: 0.68, nearby: true }
        : together && !state.reducedMotion ? { x: side, y: 0, nearby: true } : state.attention,
      motion: motion.state === 'walking' ? { ...motion, speed: motion.speed / scale } : motion,
    });
    const first = turn(1);
    const second: CharacterPose = { ...turn(-1), speaking: false, activity: null };
    if (solo) {
      second.activity = solo;
      if (!state.activity && soloTime < 7) first.attention = { x: 0.68, y: 0.18, nearby: true };
      if (solo === 'nest' && soloTime > 9 && !state.activity) first.mood = 'relaxing';
      if (solo === 'invite' && !state.activity && soloTime > 6.6) {
        first.attention = { x: 1, y: 0.55, nearby: true };
        if (soloTime > 8) first.activity = 'stretch';
      }
    } else if (state.activity === 'intercept') {
      first.mood = 'idle';
      first.activity = null;
      first.attention = { x: 1, y: 0.66, nearby: true };
      second.activity = 'catch';
    } else if (state.activity === 'catch' || state.activity === 'retrieve') {
      second.mood = 'idle';
      second.attention = { x: -1, y: 0.5, nearby: true };
    }
    // The right pet reaches the door first; the left follows into the same cottage.
    const entering = motion.state === 'home-entering';
    if (entering) second.motion = { ...motion, progress: Math.min(1, motion.progress * 1.65) };
    primary.pose(first, time, delta);
    buddy.pose(second, time + 0.46, delta);
    sharedBall.visible = rally;
    if (rally) {
      firstBall.visible = secondBall.visible = false;
      sharedBall.scale.setScalar(scale * 0.21);
      sharedBall.position.set(pass * scale * 0.82, scale * (0.21 + (state.reducedMotion ? 0 : 0.49 * (1 - pass * pass))), scale * 0.91);
      sharedBall.rotation.z = -pass * 3;
    }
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
    const leader = round % 2 === 0 ? 1 : -1;
    const place = (group: Group, side: number, amount: number) => {
      const phase = MathUtils.clamp((beat - (side === leader ? 1.1 : 1.9)) / 0.58, 0, 1);
      const hop = rally ? 0 : greeting * Math.sin(Math.PI * phase) ** 2;
      if (rally) amount = greeting * Math.max(0, -side * pass) ** 5;
      group.rotation.y = side * greeting * 0.23;
      group.rotation.z = -side * (amount * 0.065 + hop * 0.09);
      group.scale.set(scale, scale * (1 - amount * 0.075), scale);
      group.position.set(-side * (spacing - hop * 0.13) * scale, hop * 0.32 * scale, 0);
    };
    place(left, 1, bow(time));
    place(right, -1, bow(time - 0.46));
    if (free && state.activity === 'welcome') {
      welcomeStart ??= time;
      const peek = 1 - MathUtils.smoothstep(time - welcomeStart, 0.25, 1.75);
      right.position.x -= scale * 1.54 * peek;
      right.position.z -= scale * 1.2 * peek;
      right.rotation.z = -0.24 * peek;
    } else welcomeStart = undefined;
    left.position.x += 2 * spacing * scale * follow;
  }

  return {
    species: partner, pose,
    dispose() {
      scene.remove(left, right, sharedBall);
      scene.add(primary.root);
      buddy.dispose();
    },
  };
}

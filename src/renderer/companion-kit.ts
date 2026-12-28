import * as THREE from 'three';
import { createToys } from './toy-kit.js';
import { DEFAULT_SETTINGS, IDLE_MOTION } from '../shared/contracts.js';
import type { CharacterPose, PetAppearance } from './pet-model.js';
import { createWardrobe } from './pet-wardrobe.js';
import type { SpeciesId } from '../shared/species.js';
import { contactShadow, createStage, sculptCoat } from './pet-sculpt.js';
import { createEyes } from './pet-eyes.js';
import { createLift } from './pet-lift.js';

type Triple = [number, number, number];

export function createCompanionKit(species: Exclude<SpeciesId, 'cat'>) {
  const root = createStage();
  const character = new THREE.Group();
  character.name = 'character';
  root.add(character);
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  const material = (color: string, roughness = 0.94): THREE.MeshPhysicalMaterial => {
    const result = new THREE.MeshPhysicalMaterial({ color, roughness });
    materials.add(result);
    return result;
  };
  const fur = material(DEFAULT_SETTINGS.coatColor, species === 'octopus' ? 0.43 : 0.94);
  const accent = material(DEFAULT_SETTINGS.accentColor);
  const ink = material('#30283d');
  const white = material('#fff8ef');
  const pink = material('#e99b9c');
  const mint = material('#80b5a2');
  function mesh(geometry: THREE.BufferGeometry, surface: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
    geometries.add(geometry);
    const result = new THREE.Mesh(geometry, surface);
    parent.add(result);
    return result;
  }
  function oval(parent: THREE.Object3D, surface: THREE.Material, position: Triple, scale: Triple): THREE.Mesh {
    const result = mesh(new THREE.SphereGeometry(1, 20, 14), surface, parent);
    result.position.set(...position);
    result.scale.set(...scale);
    return result;
  }
  function line(parent: THREE.Object3D, surface: THREE.Material, points: Triple[], radius = 0.018): THREE.Mesh {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), 24, radius, 8), surface, parent);
  }
  const coat = sculptCoat(species, mesh);
  const contact = contactShadow(character, mesh);
  const lift = createLift();
  materials.add(coat.material);
  materials.add(contact.material);
  let wardrobe: ReturnType<typeof createWardrobe>;
  function face(parent: THREE.Object3D, skull: THREE.Object3D, body: THREE.Object3D,
    spacing: number, z: number, size: number, lip: number) {
    wardrobe = createWardrobe(species, parent, skull, body, toys, spacing, z, size, mesh, material);
    const expression = createEyes(parent, mesh, species === 'panda' ? white : ink, ink, spacing, z, size);
    materials.add(expression.material);
    const smile = line(parent, ink, [[-0.13, -0.3, lip], [0, -0.351, lip + 0.012], [0.13, -0.3, lip]], 0.018);
    const frown = line(parent, ink, [[-0.12, -0.35, lip], [0, -0.3, lip + 0.012], [0.12, -0.35, lip]], 0.019);
    smile.name = 'smile';
    frown.name = 'frown';
    const mouth = oval(parent, ink, [0, -0.325, lip + 0.01], [0.075, 0.09, 0.025]);
    mouth.name = 'mouth';
    const tongue = oval(mouth, pink, [0, -0.35, 0.45], [0.65, 0.4, 0.6]);
    let previousMood = '';
    let moodStarted = 0;
    return { pose(state: CharacterPose, time: number, lookX: number, lookY: number, ease: number): void {
      wardrobe.pose(walkBlend);
      const scared = state.motion?.state === 'falling';
      const asleep = state.mood === 'sleeping' && !scared;
      const happy = state.mood === 'purring' && !scared;
      const angry = state.mood === 'irritated' && !scared;
      if (previousMood !== state.mood) { previousMood = state.mood; moodStarted = time; }
      const yawning = state.mood === 'yawning';
      expression.pose(state, time, lookX, lookY, asleep || happy || yawning, restBlend, ease);
      mouth.visible = !asleep && (Boolean(scared) || state.speaking || state.mood === 'eating' || yawning || state.mood === 'hungry');
      smile.visible = !mouth.visible && !angry && !asleep;
      frown.visible = angry && !mouth.visible;
      const yawn = state.reducedMotion ? 0.8 : Math.sin(Math.min(1, Math.max(0, (time - moodStarted) / 4.5)) * Math.PI);
      mouth.scale.y = yawning ? 0.015 + yawn * 0.18 : scared ? 0.14 : 0.04 + Math.abs(Math.sin(time * 10)) * 0.05;
      tongue.visible = !scared && !yawning;
    } };
  }

  const toys = createToys(root, character, species, mesh, material);
  const { laptop, bowl, ball, house, poseHome } = toys;
  const hearts = new THREE.Group();
  hearts.name = 'hearts';
  character.add(hearts);
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(-0.2, 0.15, -0.08, 0.32, 0, 0.2);
    shape.bezierCurveTo(0.08, 0.32, 0.2, 0.15, 0, 0);
    const heart = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }), pink, hearts);
    heart.position.set(side * 0.96, side < 0 ? 1.9 : 2.15, 0.1);
    heart.rotation.z = -side * 0.2;
  }
  const sleep = new THREE.Group();
  sleep.name = 'sleep';
  character.add(sleep);
  line(sleep, white, [[0.8, 1.4, 0.2], [1, 1.4, 0.2], [0.8, 1.2, 0.2], [1, 1.2, 0.2]], 0.025);
  line(sleep, white, [[1.02, 1.65, 0.1], [1.18, 1.65, 0.1], [1.02, 1.49, 0.1], [1.18, 1.49, 0.1]], 0.021);

  let lookX = 0;
  let lookY = 0;
  let sleepBlend = 0;
  let eatBlend = 0;
  let walkBlend = 0;
  let restBlend = 0;
  let affection = 0;
  function update(state: CharacterPose, elapsed: number, delta = 1 / 30) {
    const dt = Math.max(0, Math.min(0.1, delta));
    const time = state.reducedMotion ? 0 : elapsed;
    const ease = state.reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
    const movement = state.motion ?? IDLE_MOTION;
    const home = movement.state.startsWith('home-');
    const entering = movement.state === 'home-entering';

    const progress = Math.max(0, Math.min(1, movement.progress));
    const falling = movement.state === 'falling';
    const jumping = movement.state === 'hopping';
    const flight = jumping && progress > 0.16 && progress < 0.84;
    const { carried, settle } = lift(state, dt);
    const compression = jumping ? progress <= 0.16 ? Math.sin(progress / 0.16 * Math.PI / 2)
      : progress >= 0.84 ? Math.sin((progress - 0.84) / 0.16 * Math.PI) : 0 : settle;
    const airborne = falling || movement.state === 'hopping' || movement.state === 'dragging';
    contact.shadow.visible = !airborne && !home;
    affection += ((state.mood === 'purring' && !airborne ? 1 : 0) - affection) * ease;
    const sleeping = state.mood === 'sleeping' && !airborne;
    const typing = state.mood === 'mimicking' && !airborne;
    const eating = state.mood === 'eating' && !airborne;
    const walking = !state.reducedMotion && !sleeping && !typing && !airborne
      && (movement.state === 'walking' || state.moving || entering);
    const engaged = !state.reducedMotion && !sleeping && !home && !airborne && state.attention.nearby;
    lookX += ((engaged ? THREE.MathUtils.clamp(state.attention.x, -1, 1) : 0) - lookX) * ease;
    lookY += ((engaged ? THREE.MathUtils.clamp(state.attention.y, -1, 1) : 0) - lookY) * ease;
    sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * (state.reducedMotion ? 1 : 1 - Math.exp(-dt * 5));
    eatBlend += ((eating ? 1 : 0) - eatBlend) * ease;
    walkBlend += ((walking ? 1 : 0) - walkBlend) * ease;
    restBlend += ((sleeping || state.mood === 'relaxing' ? 1 : 0) - restBlend) * ease;
    const turn = entering ? THREE.MathUtils.clamp((progress - 0.55) / 0.15, 0, 1) : 0;
    const facing = entering ? 1.22 + turn * (Math.PI - 1.22) : walking || home || movement.state === 'hopping' ? movement.direction * 1.22 : 0;
    character.rotation.y += (facing - character.rotation.y) * ease;
    poseHome(movement, state.reducedMotion);
    laptop.visible = typing;
    bowl.visible = eating;
    ball.rotation.z = Math.sin(time * 3) * -3;
    ball.visible = state.mood === 'playing' && !airborne;
    ball.position.set(Math.sin(time * 3) * 0.75, 0.16 + Math.abs(Math.sin(time * 4)) * 0.15, 0.8);
    toys.poseStory(state);
    hearts.visible = state.mood === 'purring' && !airborne;
    hearts.position.y = Math.sin(time * 2) * 0.04;
    sleep.visible = sleeping;
    sleep.position.y = Math.sin(time * 1.7) * 0.035;
    return { time, dt, ease, movement, home, walking, falling, airborne, sleeping, typing, eating, flight, compression, carried, affection,
      sleep: sleepBlend, eat: eatBlend, walk: walkBlend, rest: restBlend, lookX, lookY };
  }
  function setAppearance(colors: PetAppearance): void {
    wardrobe.dress(colors);
    fur.color.set(colors.coatColor);
    accent.color.set(colors.coatPattern === 'single' ? colors.coatColor : colors.accentColor);
    coat.paint(fur.color, accent.color);
  }
  function diagnostics() {
    return { lookX: lookX * 0.48, lookY: lookY * 0.22, facing: character.rotation.y,
      color: fur.color.getHexString(), accent: accent.color.getHexString(), foodVisible: bowl.visible, homeVisible: house.visible };
  }
  function dispose(): void {
    for (const geometry of geometries) geometry.dispose();
    for (const surface of materials) surface.dispose();
  }
  return { root, character, material, mesh, oval, line, face, fur, accent, ink, white, pink, mint, coat,
    laptop, bowl, ball, hearts, sleep, house, flutter: toys.flutter, update, setAppearance, diagnostics, dispose };
}

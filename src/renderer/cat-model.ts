import * as THREE from 'three';
import { createToys } from './toy-kit.js';
import type { CoatColors } from '../shared/contracts.js';
import { DEFAULT_SETTINGS, IDLE_MOTION } from '../shared/contracts.js';
import { legJoint, pawStep, strideWeight, walkBob, WALK_CYCLE_PIXELS, WALK_YAW } from './cat-gait.js';
import { ContinuousLeg } from './cat-leg.js';
import { SoftLimb } from './soft-limb.js';
import { contactShadow, createStage, sculptCoat } from './pet-sculpt.js';
import { createEyes } from './pet-eyes.js';
import { createLift } from './pet-lift.js';
import { createWardrobe } from './pet-wardrobe.js';
import { createIdlePose, poseCareHead, type CharacterPose, type PetAppearance } from './pet-model.js';
export type { CharacterPose } from './pet-model.js';

export function createCatModel() {
  const root = createStage();
  const character = new THREE.Group();
  root.add(character);
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const material = (color: string, roughness = 0.94, clearcoat = 0): THREE.MeshPhysicalMaterial => {
    const result = new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, metalness: 0 });
    materials.push(result);
    return result;
  };
  const fur = material('#bda6df');
  const browFur = material('#9b80c3');
  const cream = material('#fff0d9');
  const peach = material('#efae99');
  const markings = material(DEFAULT_SETTINGS.accentColor);
  const ink = material('#433047', 0.36);

  function mesh(geometry: THREE.BufferGeometry, surface: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
    geometries.push(geometry);
    const result = new THREE.Mesh(geometry, surface);
    result.castShadow = true;
    result.receiveShadow = false;
    parent.add(result);
    return result;
  }
  function oval(parent: THREE.Object3D, surface: THREE.Material,
    position: [number, number, number], scale: [number, number, number]): THREE.Mesh {
    const result = mesh(new THREE.SphereGeometry(1, 20, 14), surface, parent);
    result.position.set(...position);
    result.scale.set(...scale);
    return result;
  }
  function line(parent: THREE.Object3D, points: number[][], surface: THREE.Material, radius = 0.016): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points.map(([x = 0, y = 0, z = 0]) => new THREE.Vector3(x, y, z)));
    return mesh(new THREE.TubeGeometry(curve, 32, radius, 8, false), surface, parent);
  }
  const torso = new THREE.Group();
  character.add(torso);
  const coat = sculptCoat('cat', mesh);
  const contact = contactShadow(character, mesh);
  materials.push(coat.material, contact.material);
  const body = coat.surface(torso, 'body');
  body.position.y = 0.67;
  body.scale.set(0.61, 0.67, 0.46);
  const feet = [-1, 1].map(side => oval(torso, fur, [side * 0.34, 0.15, 0.24], [0.28, 0.17, 0.34]));
  const arms = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.48, 0.89, 0.23);
    torso.add(pivot);
    const sleeve = new SoftLimb([new THREE.Vector3(0, 0.08, 0), new THREE.Vector3(side * 0.025, -0.12, 0.04),
      new THREE.Vector3(0, -0.33, 0.11), new THREE.Vector3(-side * 0.05, -0.49, 0.16)], [0.07, 0.167, 0.149, 0.128], 16);
    mesh(sleeve.geometry, fur, pivot);
    oval(pivot, markings, [-side * 0.05, -0.49, 0.16], [0.157, 0.132, 0.17]);
    return pivot;
  });
  const legs = [0, 0.5, 0.75, 0.25].map((offset, index) => {
    const group = new THREE.Group();
    torso.add(group);
    const hip = new THREE.Vector3(index % 2 ? 0.33 : -0.33, 0.74, index < 2 ? 0.46 : -0.62);
    const surface = new ContinuousLeg(fur);
    group.add(surface.mesh);
    geometries.push(surface.geometry);
    const foot = oval(group, markings, [hip.x, 0.12, hip.z], [0.17, 0.12, 0.23]);
    return { group, hip, surface, foot, offset, bend: index < 2 ? 1 as const : -1 as const };
  });
  const knee = new THREE.Vector3();
  const tail = new THREE.Group();
  tail.position.set(0.39, 0.37, -0.18);
  torso.add(tail);
  const tailPath = [[0, 0], [0.36, -0.03], [0.7, 0.09], [0.84, 0.36], [0.82, 0.62], [0.68, 0.76], [0.55, 0.73], [0.513, 0.696], [0.49, 0.673]];
  const tailSkin = new SoftLimb(tailPath.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    [0.155, 0.154, 0.142, 0.132, 0.12, 0.105, 0.086, 0.066, 0.002], 36);
  tailSkin.geometry.addGroup(0, 25 * 14 * 6, 0);
  tailSkin.geometry.addGroup(25 * 14 * 6, 11 * 14 * 6, 1);
  const plume = mesh(tailSkin.geometry, fur, tail);
  plume.material = [fur, markings];

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.63, 0.035);
  character.add(head);
  const skull = coat.surface(head, 'head');
  skull.scale.set(0.91, 0.79, 0.64);
  const ears = [-1, 1].map(side => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.62, 0.58, -0.01);
    ear.rotation.z = side * -0.24;
    head.add(ear);
    const shape = new THREE.Shape();
    shape.moveTo(-0.3, -0.22);
    shape.quadraticCurveTo(-0.15, 0.36, 0, 0.43);
    shape.quadraticCurveTo(0.12, 0.4, 0.3, -0.22);
    shape.quadraticCurveTo(0, -0.3, -0.3, -0.22);
    const outer = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.19, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 3, steps: 1 }), side === 1 ? markings : fur, ear);
    outer.position.z = -0.12;
    const inner = mesh(new THREE.ShapeGeometry(shape, 16), peach, ear);
    inner.scale.set(0.63, 0.64, 1);
    inner.position.set(0, -0.015, 0.12);
    return ear;
  });
  const eyeFit = [0.383, 0.586, 1.18] as const;
  const expression = createEyes(head, mesh, ink, browFur, ...eyeFit);
  const { eyes } = expression;
  materials.push(expression.material);
  oval(head, ink, [0, -0.214, 0.729], [0.071, 0.047, 0.041]);
  const smile = line(head, [[-0.17, -0.32, 0.725], [-0.085, -0.365, 0.754], [0, -0.31, 0.755], [0.085, -0.365, 0.754], [0.17, -0.32, 0.725]], ink, 0.015);
  const frown = line(head, [[-0.12, -0.36, 0.733], [0, -0.31, 0.76], [0.12, -0.36, 0.733]], ink, 0.018);
  const mouth = oval(head, ink, [0, -0.36, 0.759], [0.09, 0.075, 0.022]);
  const tongue = oval(mouth, peach, [0, -0.27, 0.2], [0.65, 0.38, 0.9]);
  tongue.castShadow = false;
  for (const side of [-1, 1]) {
    for (const lift of [-0.045, 0.04]) {
      line(head, [[side * 0.57, -0.26 + lift, 0.5], [side * 0.78, -0.27 + lift * 1.8, 0.5], [side * 0.95, -0.25 + lift * 2.5, 0.43]], cream, 0.009);
    }
  }

  const toys = createToys(root, character, 'cat', mesh, material);
  const { laptop, bowl, ball, house, poseHome } = toys;
  const wardrobe = createWardrobe('cat', head, skull, body, toys, ...eyeFit, mesh, material);
  const hearts = new THREE.Group();
  character.add(hearts);
  for (const [x, y, size] of [[-1.06, 1.95, 0.15], [1.01, 2.27, 0.12]]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(-1.5, 1, -0.7, 2.2, 0, 1.3);
    shape.bezierCurveTo(0.7, 2.2, 1.5, 1, 0, 0);
    const heart = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.06, bevelSegments: 2, steps: 1 }), peach, hearts);
    heart.position.set(x!, y!, 0.15);
    heart.scale.setScalar(size!);
  }
  const sleep = new THREE.Group();
  character.add(sleep);
  line(sleep, [[0.93, 2.2, 0.2], [1.14, 2.2, 0.2], [0.93, 2.0, 0.2], [1.14, 2.0, 0.2]], cream, 0.026);
  line(sleep, [[1.14, 2.53, 0], [1.3, 2.53, 0], [1.14, 2.38, 0], [1.3, 2.38, 0]], cream, 0.02);

  const lift = createLift();
  let affection = 0;
  let lookX = 0;
  let lookY = 0;
  const idlePose = createIdlePose(toys.flutter);
  let stridePhase = 0;
  let walkBlend = 0;
  let eatingBlend = 0;
  let restBlend = 0;
  let sleepBlend = 0;
  let lastMood = '';
  let moodStarted = 0;
  function setCoat(colors: CoatColors): void {
    fur.color.set(colors.coatColor);
    markings.color.set(colors.coatPattern === 'single' ? colors.coatColor : colors.accentColor);
    browFur.color.copy(fur.color).multiplyScalar(0.5);
    coat.paint(fur.color, markings.color);
  }
  setCoat(DEFAULT_SETTINGS);
  function setAppearance(settings: PetAppearance): void {
    setCoat(settings);
    wardrobe.dress(settings);
  }
  function pose(state: CharacterPose, elapsed: number, delta = 1 / 30): void {
    const motion = !state.reducedMotion;
    const time = motion ? elapsed : 0;
    const engaged = motion && state.attention.nearby && state.mood !== 'sleeping' && state.mood !== 'home' && state.motion?.state !== 'dragging';
    const ease = motion ? 1 - Math.exp(-Math.max(0, delta) * 10) : 1;
    lookX += ((engaged ? Math.max(-1, Math.min(1, state.attention.x)) : 0) - lookX) * ease;
    lookY += ((engaged ? Math.max(-1, Math.min(1, state.attention.y)) : 0) - lookY) * ease;
    const movement = state.motion ?? IDLE_MOTION;
    if (lastMood !== state.mood) { lastMood = state.mood; moodStarted = elapsed; }
    const home = movement.state.startsWith('home-');
    const entering = movement.state === 'home-entering';

    const progress = movement.progress;
    const scared = movement.state === 'falling';
    const happy = !scared && state.mood === 'purring';
    const sleeping = !scared && state.mood === 'sleeping';
    sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * (motion ? 1 - Math.exp(-delta * 5) : 1);
    const grumpy = state.mood === 'irritated';
    const typing = !scared && state.mood === 'mimicking';
    const eating = !scared && state.mood === 'eating';
    eatingBlend += ((eating ? 1 : 0) - eatingBlend) * ease;
    const playing = state.mood === 'playing';
    const airborne = movement.state === 'hopping' || movement.state === 'dragging' || scared;
    const jumping = movement.state === 'hopping';
    const inFlight = jumping && progress > 0.16 && progress < 0.84;
    const crouch = jumping && progress <= 0.16 ? Math.sin(progress / 0.16 * Math.PI / 2) : 0;
    const landing = jumping && progress >= 0.84 ? Math.sin((progress - 0.84) / 0.16 * Math.PI) : 0;
    const { carried, settle } = lift(state, delta);
    const compression = Math.max(crouch, landing, settle) * 0.13;
    affection += ((happy ? 1 : 0) - affection) * ease;
    const resting = !airborne && !state.moving && (sleeping || state.mood === 'relaxing');
    restBlend += ((resting ? 1 : 0) - restBlend) * ease;
    const yawning = !airborne && state.mood === 'yawning';
    const yawn = yawning ? motion ? Math.sin(Math.min(1, (elapsed - moodStarted) / 4.5) * Math.PI) : 0.8 : 0;
    const approachingDoor = entering && progress < 0.55;
    const crossingDoor = entering && progress > 0.7;
    const walking = motion && (movement.state === 'walking' || approachingDoor || crossingDoor || state.moving) && !sleeping && !typing && !airborne;
    walkBlend += ((walking || home ? 1 : 0) - walkBlend) * (1 - Math.exp(-delta * 9));
    if (!motion || airborne) walkBlend = 0;
    if (walking) stridePhase += delta * (entering ? approachingDoor ? 2.85 / 1.65 / 0.6 : 1.5 / 0.9 / 0.6 : movement.speed / WALK_CYCLE_PIXELS);
    const stride = walking ? Math.sin(stridePhase * Math.PI * 4) : 0;
    const walkLift = walkBob(stridePhase) * walkBlend;
    const doorwayTurn = entering ? Math.min(1, Math.max(0, (progress - 0.55) / 0.15)) : 0;
    const targetFacing = entering ? WALK_YAW + doorwayTurn * (Math.PI - WALK_YAW) : walking || home || jumping ? movement.direction * WALK_YAW : 0;
    character.rotation.y += (targetFacing - character.rotation.y) * ease;
    poseHome(movement, state.reducedMotion);
    const breath = motion ? Math.sin(time * 2) * (0.012 - walkBlend * 0.008) : 0;
    body.position.set(-sleepBlend * 0.35, 0.67 + walkBlend * 0.25 + breath + walkLift * 0.008 - restBlend * 0.13 - sleepBlend * 0.13 - compression * 0.4, -walkBlend * 0.12);
    body.scale.set(0.61 - walkBlend * 0.15 + restBlend * 0.035 + sleepBlend * 0.1, 0.67 - walkBlend * 0.17 - restBlend * 0.15 - sleepBlend * 0.12 - compression, 0.46 + walkBlend * 0.29 + restBlend * 0.07 + sleepBlend * 0.1);
    contact.shadow.visible = !airborne && !home;
    const weight = strideWeight(walkBlend, character.rotation.y);
    body.rotation.z = Math.sin(stridePhase * Math.PI * 2) * weight * 0.035;
    torso.rotation.y = lookX * 0.09 * (1 - walkBlend);
    head.position.x = sleepBlend * 0.52 + affection * Math.sin(time * 2.4) * 0.074;
    head.position.y = 1.63 + eatingBlend * (-0.58 + Math.sin(time * 5) * 0.035) + breath - walkBlend * 0.1
      + walkLift * 0.004 - restBlend * 0.23 - sleepBlend * 0.63 - compression * 0.9 + yawn * 0.07 - (entering ? doorwayTurn * 0.18 : 0);
    head.position.y += carried * 0.065 - affection * 0.07;
    head.position.z = 0.035 + walkBlend * 0.4 + eatingBlend * 0.25 + sleepBlend * 0.14;
    head.scale.setScalar(1 - walkBlend * 0.13 - sleepBlend * 0.18);
    head.rotation.set(lookY * 0.22 + eatingBlend * (0.65 + Math.sin(time * 5) * 0.035) + restBlend * 0.17 - yawn * 0.22 + (typing ? 0.09 + Math.sin(time * 4) * 0.025 : 0),
      lookX * 0.48 + (playing ? Math.sin(time * 3) * 0.18 : 0), grumpy ? -0.095 :
        affection * Math.sin(time * 2.4) * 0.14 - lookX * 0.035 - sleepBlend * 0.28 + carried * 0.08);
    tail.position.set(0.39 - walkBlend * 0.31 - sleepBlend * 1.11, 0.37 + walkBlend * 0.35 - sleepBlend * 0.1, -0.18 - walkBlend * 0.6 + sleepBlend * 0.48);
    tail.rotation.z = sleepBlend + (motion ? Math.sin(time * (grumpy ? 11 : 2)) * (grumpy ? 0.35 : 0.06) : 0);
    tail.rotation.y = restBlend * 0.75;
    tail.rotation.x = walkBlend * -0.68 + (motion ? Math.sin(time * 1.65) * 0.13 : 0);
    const gesture = idlePose(head, state, time);
    body.scale.z += gesture.stretch * 0.19;
    body.position.y -= gesture.stretch * 0.11;
    poseCareHead(head, state);
    wardrobe.pose(walkBlend);
    expression.pose(state, time, lookX, lookY, happy || sleeping || yawn >= 0.3, restBlend, ease);
    ears.forEach((ear, index) => {
      const side = index === 0 ? -1 : 1;
      const twitch = motion && !sleeping ? Math.max(0, Math.sin(time * 1.27 + index * 2.7)) ** 42 : 0;
      const target = side * ((grumpy ? -0.56 : sleeping ? -0.38 : -0.24) - twitch * 0.19);
      ear.rotation.z += (target - ear.rotation.z) * ease;
    });
    const snoring = sleeping && motion && Math.sin(time * 1.7) > 0.6;
    smile.visible = !scared && !grumpy && !state.speaking && !eating && !snoring && !yawning && state.mood !== 'hungry';
    frown.visible = grumpy && !state.speaking;
    mouth.visible = scared || state.speaking || eating || snoring || yawning || state.mood === 'hungry';
    mouth.scale.y = scared ? 0.12 : yawning ? 0.015 + yawn * 0.18 : snoring ? 0.04 : state.speaking || eating ? 0.075 * (motion ? 0.3 + Math.abs(Math.sin(time * (eating ? 8 : 12))) * 0.8 : 0.5) : 0.075;
    arms.forEach((arm, index) => {
      const side = index === 0 ? -1 : 1;
      arm.visible = walkBlend < 0.4;
      arm.rotation.x = jumping ? inFlight ? -1.05 : -Math.max(crouch, landing) * 0.35
        : airborne ? -0.45 : resting ? -0.55 + (sleeping || !motion ? 0 : Math.sin(time * 2 + index * Math.PI) * 0.12)
        : typing ? -0.8 + (motion ? Math.sin(time * 15 + index * Math.PI) * 0.16 : 0)
        : playing && motion ? -0.55 + Math.sin(time * 3 + index * Math.PI) * 0.5 : stride * side * 0.42;
      arm.rotation.z = scared ? side * (1.35 + Math.sin(time * 17 + index) * 0.18) : typing ? side * 0.12 : airborne ? side * 0.18 : playing ? side * -0.3 : 0;
      arm.rotation.x += sleepBlend * (-1.3 - arm.rotation.x);
      arm.rotation.x -= gesture.stretch * 0.97 + (index === 0 ? gesture.groom * 1.78 : 0);
      arm.rotation.z += index === 0 ? gesture.groom * 0.39 : 0;
      if (state.prop === 'catch' && index === 0) {
        arm.rotation.x = -0.74;
        arm.rotation.z = THREE.MathUtils.smoothstep(state.sceneTime ?? 0, 1, 1.4) * 1.1;
      }
      const armX = side * (0.44 - walkBlend * 0.15 - restBlend * 0.13 - (typing ? 0.1 : 0));
      const armY = 0.89 - walkBlend * 0.27 - restBlend * 0.43 + Math.max(0, stride * side) * 0.08 - carried * 0.09 - (typing ? 0.11 : 0);
      arm.position.set(armX + sleepBlend * ((index === 0 ? 0.2 : 0.65) - armX), armY + sleepBlend * (0.22 - armY), 0.23 + walkBlend * 0.25 + sleepBlend * 0.17);
      if (grumpy && index === 1 && motion) arm.position.y += Math.max(0, Math.sin(time * 8)) * 0.13;
    });
    feet.forEach((foot, index) => {
      const step = stride * (index === 0 ? 1 : -1);
      foot.visible = walkBlend < 0.4;
      foot.position.z = 0.24 - walkBlend * 0.83;
      foot.position.x = (index === 0 ? -0.43 : 0.43) * (1 - sleepBlend) + (-0.58 + index * 0.3) * sleepBlend;
      foot.position.y = 0.15 + (jumping ? inFlight ? 0.16 : 0 : airborne ? 0.12 : 0);
      foot.rotation.x = airborne ? 0.35 : step * 0.15;
      const kick = gesture.swing * (index ? 1 : -1);
      foot.position.z += gesture.dangle * 0.17 + kick * 0.10;
      foot.position.y += kick * 0.055;
      foot.rotation.x += gesture.dangle * 0.32 + kick * 0.22;
      foot.scale.y = 0.17 + gesture.dangle * 0.04;
    });
    legs.forEach(leg => {
      const step = pawStep(stridePhase + leg.offset, weight);
      leg.group.visible = walkBlend >= 0.4;
      leg.foot.rotation.x = step.roll;
      leg.hip.y = 0.74 + walkLift * 0.008 + leg.hip.x * body.rotation.z;
      leg.foot.position.set(leg.hip.x, 0.12 + step.lift, leg.hip.z + step.forward);
      const joint = legJoint(leg.hip.y, leg.hip.z, leg.foot.position.y, leg.foot.position.z, leg.bend);
      knee.set(leg.hip.x, joint.y, joint.z);
      if (leg.group.visible) leg.surface.update(leg.hip, knee, leg.foot.position, leg.bend === 1);
    });
    laptop.visible = typing;
    bowl.visible = eating;
    ball.rotation.z = Math.sin(time * 3) * -3;
    ball.visible = playing;
    ball.position.x = motion ? Math.sin(time * 3) * 0.8 : 0.8;
    ball.position.y = 0.17 + (motion ? Math.abs(Math.sin(time * 5)) * 0.22 : 0);
    ball.position.z = 0.78;
    toys.poseStory(state);
    hearts.visible = happy && !sleeping;
    hearts.position.y = motion ? Math.sin(time * 2.5) * 0.045 : 0;
    sleep.visible = sleeping;
    sleep.position.y = -sleepBlend * 0.7 + (motion ? Math.sin(time * 1.7) * 0.06 : 0);
    sleep.scale.setScalar(motion ? 0.96 + Math.sin(time * 1.7) * 0.04 : 1);
    character.rotation.z = playing && motion ? Math.sin(time * 3) * 0.035 : airborne && grumpy && motion ? Math.sin(time * 12) * 0.07 : 0;
  }

  function dispose(): void {
    for (const geometry of geometries) geometry.dispose();
    for (const surface of materials) surface.dispose();
  }
  function diagnostics() {
    return { lookX: head.rotation.y, lookY: head.rotation.x, facing: character.rotation.y, color: fur.color.getHexString(),
      accent: markings.color.getHexString(), foodVisible: bowl.visible, homeVisible: house.visible };
  }
  return { root, character, house, torso, head, eyes, arms, feet, legs, ears, mouth, smile, frown, laptop, ball, bowl, hearts, sleep, pose,
    setCoat, setAppearance, diagnostics, coatMaterials: { fur, markings }, dispose };
}

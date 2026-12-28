import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { WALK_CYCLE_PIXELS } from './cat-gait.js';
import { createPetModel } from './pet-models.js';
import type { CharacterPose } from './pet-model.js';
import { blinkClosure } from './pet-eyes.js';

const idle: CharacterPose = { mood: 'idle', moving: false, speaking: false, reducedMotion: false,
  attention: { x: 0, y: 0, nearby: false } };
const companions = ['dog', 'panda', 'octopus'] as const;

test('species scenes progress, yield to care, and leave no props behind in Still', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    try {
      const story = { ...idle, activity: 'story' as const };
      const prop = find(model.root, species === 'cat' ? 'butterfly' : species === 'dog' ? 'ball' : 'story-toy');
      model.pose(story, 0);
      model.pose(story, 1);
      assert.equal(prop.visible, true);
      model.pose(story, 6.5);
      if (species === 'cat') assert.equal(prop.visible, false);
      if (species === 'dog') assert.equal(find(model.root, 'sleep').visible, true);
      model.pose({ ...story, mood: 'eating' }, 6.6);
      assert.equal(prop.visible, false);
      assert.ok(model.diagnostics().foodVisible);
      model.pose({ ...story, reducedMotion: true }, 7);
      assert.equal(prop.visible, false);
      const home = { ...idle, motion: { state: 'home-entering' as const, speed: 0, direction: 1 as const, progress: 0.4 } };
      model.pose(home, 8);
      assert.equal(find(model.root, 'porch-ball').visible, false);
      model.pose({ ...home, keepsBall: true }, 9);
      assert.equal(find(model.root, 'porch-ball').visible, true);
    } finally { model.dispose(); }
  }
});

test('fetch ends with a bat, delivery, hug or tentacle pass', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    try {
      const ball = find(model.root, 'ball');
      const caught = { ...idle, activity: 'catch' as const };
      if (species === 'dog') {
        model.pose({ ...idle, moving: true, activity: 'retrieve' }, 0);
        assert.ok(ball.visible && ball.position.y > 1);
      }
      model.pose(caught, 1);
      model.pose(caught, 1.4);
      const first = ball.position.clone();
      if (species === 'octopus') {
        model.pose(caught, 2.2);
        assert.ok(first.x > 0 && ball.position.x < 0);
      }
      model.pose(caught, 2.8);
      assert.ok(ball.visible);
      if (species === 'cat') assert.ok(ball.position.x > first.x + 1);
      if (species === 'dog') assert.ok(ball.position.y < 0.25);
      if (species === 'panda') assert.ok(ball.position.y > first.y);
      model.pose(idle, 3);
      assert.equal(ball.visible, false);
    } finally { model.dispose(); }
  }
});

test('affectionate pets lean toward the pointer without changing Still or Focus', () => {
  const model = createPetModel('cat');
  try {
    const looking = { ...idle, personality: 'affectionate' as const, attention: { x: 1, y: 0, nearby: true } };
    const head = find(model.root, 'head');
    model.pose(looking, 1);
    assert.ok(head.position.x > 0.1);
    model.pose({ ...looking, quiet: true }, 2);
    assert.equal(head.position.x, 0);
    model.pose({ ...looking, reducedMotion: true }, 3);
    assert.equal(head.position.x, 0);
  } finally { model.dispose(); }
});

test('dog and panda stance feet cancel travel in either direction, then settle flat', () => {
  for (const species of ['dog', 'panda'] as const) for (const direction of [-1, 1] as const) {
    const model = createPetModel(species);
    try {
      const paw = find(model.root, 'paw-0');
      const walking = { ...idle, moving: true, motion: { state: 'walking' as const, direction, speed: WALK_CYCLE_PIXELS, progress: 0 } };
      const planted: number[] = [];
      for (let i = 0; i < 90; i++) {
        model.pose(walking, i / 30, 1 / 30);
        if (i === 63 || i === 77) planted.push(paw.getWorldPosition(new Vector3()).x + direction * i / 30 * WALK_CYCLE_PIXELS * 2.82 / 236);
        if (i === 83) assert.notEqual(paw.rotation.x, 0);
      }
      assert.ok(Math.abs(planted[1]! - planted[0]!) < 0.00001);
      model.pose({ ...idle, reducedMotion: true }, 4);
      assert.equal(Math.abs(paw.rotation.x), 0);
    } finally { model.dispose(); }
  }
});

test('a butterfly crosses each pet and leaves immediately on interruption or Still', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    const watch = { ...idle, activity: 'watch' as const };
    try {
      const butterfly = find(model.root, 'butterfly');
      model.pose(watch, 10);
      model.pose(watch, 11);
      assert.ok(butterfly.visible && butterfly.position.x > 1);
      model.pose(watch, 13);
      assert.ok(butterfly.position.x < -1);
      model.pose({ ...watch, reducedMotion: true }, 13.1);
      assert.equal(butterfly.visible, false);
      model.pose({ ...watch, mood: 'eating' }, 14);
      assert.equal(butterfly.visible, false);
    } finally { model.dispose(); }
  }
});

test('stretch lowers each head but cannot animate a reduced-motion pet', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    try {
      const height = (time: number, reducedMotion: boolean) => {
        model.pose({ ...idle, activity: 'stretch', reducedMotion }, time);
        return find(model.root, 'head').position.y;
      };
      assert.ok(height(0, false) - height(2.5, false) > 0.3);
      assert.equal(height(4, true), height(6, true));
    } finally { model.dispose(); }
  }
});

test('all cottage doors open before entry and close for the goodbye, with no puff in Still', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    try {
      const door = find(model.root, 'cottage-door');
      const goodbye = find(model.root, 'goodbye');
      const motion = { state: 'home-entering' as const, progress: 0.45, direction: 1 as const, speed: 0 };
      model.pose({ ...idle, motion }, 1);
      assert.ok(door.rotation.y > Math.PI / 2);
      const leaving = { ...motion, state: 'home-leaving' as const, progress: 0.2 };
      model.pose({ ...idle, motion: leaving }, 2);
      assert.equal(door.rotation.y, 0);
      assert.equal(goodbye.visible, true);
      model.pose({ ...idle, motion: leaving, reducedMotion: true }, 3);
      assert.equal(goodbye.visible, false);
      model.pose(idle, 4);
      assert.equal(model.diagnostics().homeVisible, false);
    } finally { model.dispose(); }
  }
});

test('blinks include a double take, with a slower opening than closing', () => {
  const closures = Array.from({ length: 1900 }, (_, frame) => blinkClosure(frame / 100));
  const starts = closures.flatMap((value, i) => value > 0 && closures[i - 1] === 0 ? [i] : []);
  assert.ok(starts.some((start, i) => i > 0 && start - starts[i - 1]! < 50));
  assert.ok(starts.some((start, i) => i > 0 && start - starts[i - 1]! > 300));
  for (const start of starts) {
    const closed = closures.indexOf(1, start);
    const open = closures.indexOf(0, closed);
    assert.ok(closed > start && open - closed > closed - start);
  }
});

test('pickup removes contact, landing settles, and still mode suppresses the blink and follow-through', () => {
  for (const species of ['cat', ...companions] as const) {
    const model = createPetModel(species);
    try {
      const shadow = find(model.root, 'contact-shadow');
      const eye = find(model.root, 'eye-left');
      const head = eye.parent!;
      const held = { ...idle, motion: { state: 'dragging' as const, direction: 1 as const, speed: 0, progress: 0 } };
      for (let i = 0; i < 30; i++) model.pose(held, i / 30);
      assert.equal(shadow.visible, false);
      for (let i = 0; i < 4; i++) model.pose(idle, 1 + i / 30);
      assert.equal(shadow.visible, true);
      const low = head.position.y;
      for (let i = 0; i < 30; i++) model.pose(idle, 1.2 + i / 30);
      assert.ok(head.position.y > low + 0.035, species);
      model.pose(idle, 2.82);
      assert.equal(eye.visible, false);
      model.pose({ ...held, reducedMotion: true }, 2.82);
      assert.equal(eye.visible, true);
      model.pose({ ...idle, reducedMotion: true }, 3);
      const still = head.position.y;
      model.pose({ ...idle, reducedMotion: true }, 12);
      assert.equal(head.position.y, still);
    } finally { model.dispose(); }
  }
});
function find(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(name);
  assert.ok(found, `Missing ${name}`);
  return found;
}
function positions(root: Object3D): number[] {
  const result: number[] = [];
  root.traverse(object => {
    result.push(...object.position.toArray(), ...object.rotation.toArray().slice(0, 3).map(Number), ...object.scale.toArray());
    if (object instanceof Mesh) result.push(...object.geometry.attributes.position!.array);
  });
  return result;
}

for (const species of companions) {
  test(`${species} has its own complete care, gaze, sleep and Home poses`, () => {
    const model = createPetModel(species);
    try {
      for (let frame = 0; frame < 60; frame++) model.pose({ ...idle, attention: { x: 1, y: -1, nearby: true } }, frame / 30);
      assert.ok(model.diagnostics().lookX > 0.47);
      const head = find(model.root, 'head');
      const upright = head.position.y;
      model.pose({ ...idle, mood: 'eating' }, 2);
      assert.equal(model.diagnostics().foodVisible, true);
      for (let frame = 0; frame < 45; frame++) model.pose({ ...idle, mood: 'eating' }, 2 + frame / 30);
      assert.ok(head.position.y < upright - 0.2);
      model.pose({ ...idle, mood: 'mimicking' }, 4);
      assert.equal(find(model.root, 'laptop').visible, true);
      assert.equal(model.diagnostics().foodVisible, false);
      model.pose({ ...idle, mood: 'purring' }, 4);
      assert.equal(find(model.root, 'hearts').visible, true);
      assert.equal(find(model.root, 'eye-left').visible, false);
      model.pose({ ...idle, mood: 'playing' }, 4);
      assert.equal(find(model.root, 'ball').visible, true);
      model.pose({ ...idle, mood: 'irritated' }, 4);
      assert.equal(find(model.root, 'frown').visible, true);
      assert.ok(find(model.root, 'eye-left').scale.y < 0.7);
      model.pose({ ...idle, mood: 'purring', motion: { state: 'falling', speed: 0, direction: 1, progress: 0.5 } }, 4);
      assert.equal(find(model.root, 'eye-left').visible, true);
      assert.equal(find(model.root, 'mouth').visible, true);
      assert.equal(find(model.root, 'hearts').visible, false);
      model.pose({ ...idle, speaking: true }, 4.1);
      assert.equal(find(model.root, 'mouth').visible, true);
      for (let frame = 0; frame < 90; frame++) model.pose({ ...idle, mood: 'sleeping' }, 5 + frame / 30);
      assert.ok(head.position.y < upright - 0.5);
      assert.equal(find(model.root, 'sleep').visible, true);
      assert.equal(find(model.root, 'laptop').visible || find(model.root, 'ball').visible || model.diagnostics().foodVisible, false);
      for (let frame = 0; frame < 60; frame++) model.pose({ ...idle, motion: { state: 'home-entering', speed: 80, direction: 1, progress: 0.98 } }, 8 + frame / 30);
      assert.equal(model.diagnostics().homeVisible, true);
      assert.equal(find(model.root, 'character').visible, false);
      model.pose(idle, 11);
      assert.equal(model.diagnostics().homeVisible, false);
      assert.equal(find(model.root, 'character').visible, true);
    } finally { model.dispose(); }
  });

  test(`${species} deforms finite limbs without rebuilding meshes and honors reduced motion`, () => {
    const model = createPetModel(species);
    try {
      const meshes: Mesh[] = [];
      model.root.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
      const geometries = meshes.map(mesh => mesh.geometry);
      const limbs = meshes.filter(mesh => /^(leg-|octopus-arm-)/.test(mesh.name));
      assert.equal(limbs.length, species === 'octopus' ? 8 : 4);
      model.pose(idle, 0);
      const before = Array.from(limbs[0]!.geometry.attributes.position!.array);
      for (let frame = 0; frame < 60; frame++) {
        model.pose({ ...idle, moving: true, motion: { state: 'walking', speed: 65, direction: -1, progress: 0 } }, frame / 30);
        assert.ok(positions(model.root).every(Number.isFinite));
        for (const limb of limbs) assert.ok(Array.from(limb.geometry.attributes.normal!.array).every(Number.isFinite));
      }
      assert.notDeepEqual(Array.from(limbs[0]!.geometry.attributes.position!.array), before);
      assert.ok(model.diagnostics().facing < -1.2);
      assert.deepEqual(meshes.map(mesh => mesh.geometry), geometries);
      const currentMeshes: Mesh[] = [];
      model.root.traverse(object => { if (object instanceof Mesh) currentMeshes.push(object); });
      assert.deepEqual(currentMeshes, meshes);
      const reduced = { ...idle, reducedMotion: true, attention: { x: 1, y: 1, nearby: true } };
      model.pose(reduced, 3);
      const fixed = positions(model.root);
      model.pose(reduced, 300);
      assert.deepEqual(positions(model.root), fixed);
      assert.equal(model.diagnostics().lookX, 0);
      model.pose(idle, 301);
      const bounds = new Box3().setFromObject(find(model.root, 'character'));
      assert.ok(bounds.min.y > -0.15 && bounds.max.y < 2.85, `Vertical bounds ${bounds.min.y}..${bounds.max.y}`);
    } finally { model.dispose(); }
  });

  test(`${species} recolors skin without rebuilding and releases all owned resources exactly once`, () => {
    const model = createPetModel(species);
    const resources = new Set<{ addEventListener(type: 'dispose', listener: () => void): void }>();
    model.root.traverse(object => {
      if (!(object instanceof Mesh)) return;
      resources.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) resources.add(material);
    });
    const counts = new Map<object, number>();
    for (const resource of resources) resource.addEventListener('dispose', () => { counts.set(resource, (counts.get(resource) ?? 0) + 1); });
    model.setAppearance({ coatPattern: 'dual', coatColor: '#112233', accentColor: '#f0e0d0' });
    assert.equal(model.diagnostics().color, '112233');
    assert.equal(model.diagnostics().accent, 'f0e0d0');
    model.setAppearance({ coatPattern: 'single', coatColor: '#112233', accentColor: '#f0e0d0' });
    assert.equal(model.diagnostics().accent, '112233');
    model.dispose();
    assert.equal(counts.size, resources.size);
    assert.ok([...counts.values()].every(count => count === 1));
  });
}

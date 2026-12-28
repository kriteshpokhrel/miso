import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Mesh, Scene, Vector3, type Object3D } from 'three';
import { IDLE_MOTION } from '../shared/contracts.js';
import { createBuddy } from './pet-buddy.js';
import type { CharacterPose } from './pet-model.js';
import { createPetModel } from './pet-models.js';

const idle: CharacterPose = {
  mood: 'idle', moving: false, speaking: false, reducedMotion: false,
  attention: { x: 0, y: 0, nearby: false },
};

function visibleBounds(root: Object3D) {
  const bounds = new Box3();
  const point = new Vector3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible(node => {
    if (!(node instanceof Mesh)) return;
    const vertices = node.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      bounds.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(node.matrixWorld));
    }
  });
  return bounds;
}

test('paired rigs fit the canvas, share one cottage and restore the original on dismissal', () => {
  for (const species of ['cat', 'dog', 'octopus', 'panda'] as const) {
    const scene = new Scene();
    const model = createPetModel(species);
    scene.add(model.root);
    const buddy = createBuddy(scene, model, species);
    try {
      assert.notEqual(buddy.species, species);
      const [left, right] = scene.children;
      assert.ok(left && right);
      for (const width of [280 / 236 * 1.41, 1.1]) {
        buddy.pose(idle, 1, 0.1, width, false);
        const a = visibleBounds(left);
        const b = visibleBounds(right);
        assert.ok(a.min.x > -width && b.max.x < width);
        assert.ok(a.max.x < b.min.x && Math.abs(a.min.y - b.min.y) < 0.08);
      }
      for (const progress of [0, 0.65, 1]) {
        buddy.pose({ ...idle, mood: 'home', motion: { ...IDLE_MOTION, state: 'home-entering', progress } }, 2, 0.1, 2.87, false);
        assert.equal(scene.getObjectsByProperty('name', 'home').filter(node => node.visible).length, 1);
        const bounds = visibleBounds(scene);
        assert.ok(bounds.min.x > -2.87 && bounds.max.x < 2.87);
        assert.equal(visibleBounds(right).isEmpty(), progress >= 0.65);
      }
    } finally {
      buddy.dispose();
      assert.deepEqual(scene.children, [model.root]);
      model.dispose();
    }
  }
});

test('buddy can nap during a primary gesture, intercept alone and peek on return', () => {
  const scene = new Scene();
  const model = createPetModel('cat');
  const buddy = createBuddy(scene, model, 'cat', 'dog');
  try {
    const right = scene.children[1]!;
    for (let i = 0; i < 110; i++) buddy.pose({ ...idle, activity: 'groom' }, i / 10, 0.1, 1.67, false);
    assert.equal(right.getObjectByName('sleep')!.visible, true);
    buddy.pose({ ...idle, activity: 'intercept', mood: 'playing' }, 11, 0.1, 1.67, false);
    assert.equal(right.getObjectByName('ball')!.visible, true);
    assert.equal(model.root.getObjectByName('ball')!.visible, false);
    assert.equal(scene.getObjectByName('shared-ball')!.visible, false);
    buddy.pose({ ...idle, activity: 'welcome' }, 12, 0.1, 1.67, false);
    assert.ok(right.position.z < 0);
    buddy.pose({ ...idle, activity: 'welcome' }, 14, 0.1, 1.67, false);
    assert.equal(right.position.z, 0);
    buddy.pose({ ...idle, quiet: true }, 29, 0.1, 1.67, false);
    assert.equal(scene.getObjectByName('shared-ball')!.visible, false);
  } finally { buddy.dispose(); model.dispose(); }
});

test('both pets track a single shared toy and return to their own poses after play', () => {
  const scene = new Scene();
  const model = createPetModel('dog');
  const buddy = createBuddy(scene, model, 'dog', 'octopus');
  try {
    const ball = scene.getObjectByName('shared-ball')!;
    const play = { ...idle, mood: 'playing' as const };
    buddy.pose(play, 0.58, 0.1, 1.67, false);
    assert.ok(ball.visible && ball.position.x > 0.4);
    assert.equal(scene.getObjectsByProperty('name', 'ball').filter(node => node.visible).length, 0);
    buddy.pose(play, 1.75, 0.1, 1.67, false);
    assert.ok(ball.position.x < -0.4);
    buddy.pose(idle, 29, 0.1, 1.67, false);
    assert.ok(ball.visible);
    buddy.pose(idle, 29, 0.1, 1.67, true);
    assert.equal(ball.visible, false);
    buddy.pose({ ...idle, reducedMotion: true }, 29, 0.1, 1.67, false);
    assert.equal(ball.visible, false);
  } finally { buddy.dispose(); model.dispose(); }
});

test('a chosen pair takes turns hopping and stops for care or reduced motion', () => {
  const scene = new Scene();
  const model = createPetModel('cat');
  const buddy = createBuddy(scene, model, 'cat', 'panda');
  try {
    assert.equal(buddy.species, 'panda');
    const [left, right] = scene.children;
    assert.ok(left && right);
    for (const time of [1.39, 2.19, 15.39]) {
      buddy.pose(idle, time, 0.1, 1.67, false);
      const [jumper, watcher] = time < 2 ? [left, right] : [right, left];
      assert.ok(jumper.position.y > 0.08 && watcher.position.y < 0.001);
      assert.ok(visibleBounds(left).max.x < visibleBounds(right).min.x);
    }
    buddy.pose(idle, 15.4, 0.1, 1.67, true);
    assert.equal(right.position.y, 0);
    buddy.pose({ ...idle, reducedMotion: true }, 15.4, 0.1, 1.67, false);
    assert.equal(right.position.y, 0);
  } finally { buddy.dispose(); model.dispose(); }
});

test('greetings yield to care and Still, and gait matches the scaled stride', () => {
  const scene = new Scene();
  const model = createPetModel('cat');
  let speed = 0;
  const buddy = createBuddy(scene, { ...model, pose(state, time, delta) {
    speed = state.motion?.speed ?? 0;
    model.pose(state, time, delta);
  } }, 'cat');
  try {
    const [left, right] = scene.children;
    assert.ok(left && right);
    for (let i = 0; i < 12; i++) buddy.pose(idle, i / 30, 1 / 30, 1.67, false);
    assert.ok(model.diagnostics().lookX > 0.4 && left.rotation.y > 0 && right.rotation.y < 0);
    assert.ok(left.scale.y < right.scale.y);
    const preview = { ...idle, attention: { x: -1, y: 0, nearby: true }, preview: { choice: 'feed' as const, strength: 1 } };
    for (let i = 0; i < 12; i++) buddy.pose(preview, 1 + i / 30, 1 / 30, 1.67, true);
    assert.ok(model.diagnostics().lookX < -0.4);
    buddy.pose({ ...idle, reducedMotion: true }, 2, 0.1, 1.67, false);
    assert.equal(model.diagnostics().lookX, 0);
    assert.equal(left.scale.y, right.scale.y);
    assert.equal(Math.abs(right.rotation.y), 0);
    buddy.pose({ ...idle, moving: true, motion: { ...IDLE_MOTION, state: 'walking', speed: 42 } }, 3, 0.1, 1.67, false);
    assert.ok(Math.abs(speed * left.scale.x - 42) < 0.001);
  } finally { buddy.dispose(); model.dispose(); }
});

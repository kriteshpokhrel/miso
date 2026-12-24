import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, MeshPhysicalMaterial, OrthographicCamera, Vector3, type Object3D } from 'three';
import { DEFAULT_SETTINGS } from '../shared/contracts.js';
import type { CharacterPose } from './pet-model.js';
import { createPetModel } from './pet-models.js';
import { seasonFor } from './pet-wardrobe.js';

const idle: CharacterPose = { mood: 'idle', moving: false, speaking: false, reducedMotion: false,
  attention: { nearby: false, x: 0, y: 0 } };
const clothes = ['hat', 'scarf', 'glasses', 'backpack'] as const;
const dressed = { ...DEFAULT_SETTINGS, hat: true, scarf: true, glasses: true, backpack: true, seasonal: true };

test('seasonal pins switch at local midnight and wrap across the year', () => {
  const motifs = Array.from({ length: 12 }, (_, month) => seasonFor(new Date(2026, month, 1)).motif);
  assert.deepEqual(motifs, ['snowflake', 'snowflake', 'blossom', 'blossom', 'blossom', 'sun', 'sun', 'sun',
    'leaf', 'leaf', 'leaf', 'snowflake']);
});

function visible(root: Object3D) {
  const names: string[] = [];
  root.traverseVisible(object => names.push(object.name));
  return names;
}

for (const species of ['cat', 'dog', 'panda', 'octopus'] as const) {
  test(`${species} dresses independently, decorates Home and releases reused resources`, () => {
    const model = createPetModel(species);
    const { root } = model;
    const releases = new Map<object, number>();
    try {
      model.setAppearance(DEFAULT_SETTINGS);
      model.pose(idle, 0);
      const original = visible(root);
      const door = root.getObjectByName('cottage-door')!.children[0];
      assert.ok(door instanceof Mesh && door.material instanceof MeshPhysicalMaterial);
      const originalColor = door.material.color.getHex();
      assert.equal(root.getObjectByName('hat'), undefined);
      for (const choice of clothes) {
        model.setAppearance({ ...DEFAULT_SETTINGS, [choice]: true });
        model.pose({ ...idle, reducedMotion: true }, 1);
        const names = visible(root);
        assert.deepEqual(clothes.filter(name => names.includes(name)), [choice]);
        assert.ok(!names.includes('seasonal-headband'));
      }
      model.setAppearance({ ...DEFAULT_SETTINGS, seasonal: true });
      assert.notEqual(door.material.color.getHex(), originalColor);
      const band = root.getObjectByName('seasonal-headband')!;
      assert.ok(visible(root).includes(band.name));
      assert.ok(!visible(root).includes('seasonal-home'));
      model.pose({ ...idle, motion: { state: 'home-leaving', direction: 1, speed: 0, progress: 0 } }, 2);
      const home = visible(root);
      assert.ok(home.includes('seasonal-home') && !home.includes(band.name));
      assert.equal(home.filter(name => name === `seasonal-${seasonFor(new Date()).motif}`).length, 2);
      root.traverse(object => {
        if (!(object instanceof Mesh)) return;
        for (const resource of [object.geometry, ...[object.material].flat()]) {
          if (releases.has(resource)) continue;
          releases.set(resource, 0);
          resource.addEventListener('dispose', () => releases.set(resource, releases.get(resource)! + 1));
        }
      });
      model.setAppearance(DEFAULT_SETTINGS);
      model.pose(idle, 3);
      assert.equal(door.material.color.getHex(), originalColor);
      assert.deepEqual(visible(root), original);
      model.setAppearance(dressed);
      assert.equal(root.getObjectByName('seasonal-headband'), band);
    } finally { model.dispose(); }
    assert.ok([...releases.values()].every(count => count === 1));
  });

  test(`${species} wearables fit the desktop camera through gaze, gait, feeding and sleep`, () => {
    const model = createPetModel(species);
    const camera = new OrthographicCamera(-1.67, 1.67, 1.41, -1.41, 0.1, 30);
    camera.position.set(0, 2.65, 8);
    camera.lookAt(0, 1.38, 0);
    camera.updateMatrixWorld();
    const point = new Vector3();
    try {
      model.setAppearance(dressed);
      for (const state of [idle, { ...idle, attention: { nearby: true, x: -1, y: 1 } },
        { ...idle, moving: true, motion: { state: 'walking', direction: 1, speed: 80, progress: 0 } },
        { ...idle, mood: 'eating' }, { ...idle, mood: 'sleeping' }] as const) {
        for (let frame = 0; frame < 24; frame++) model.pose(state, frame / 10, 0.1);
        model.root.updateMatrixWorld();
        for (const name of [...clothes, 'seasonal-headband']) {
          const item = model.root.getObjectByName(name)!;
          let extent = 0;
          item.traverseVisible(child => {
            if (!(child instanceof Mesh)) return;
            const positions = child.geometry.getAttribute('position');
            for (let i = 0; i < positions.count; i++) {
              point.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).project(camera);
              extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
            }
          });
          assert.ok(extent > 0 && extent < 1, `${name} ${state.mood}: ${extent}`);
        }
      }
    } finally { model.dispose(); }
  });
}

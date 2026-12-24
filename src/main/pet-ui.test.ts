import assert from 'node:assert/strict';
import test from 'node:test';
import { CARE_HEIGHT, careOrbit, petUiBounds } from '../shared/pet-ui.js';

test('both wheel orientations space adjacent targets equally and tighten the arc at Tiny', () => {
  for (const below of [true, false]) for (const scale of [0.5, 0.7, 1, 1.3, 1.5]) {
    const points = Array.from({ length: 5 }, (_, i) => careOrbit(i, 430, below, 270, scale));
    const gaps = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
    assert.ok(Math.min(...gaps) > 72);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.001);
    assert.equal(points[2]!.x, 215);
    if (scale === 0.5) assert.ok(points[0]!.x > careOrbit(0).x);
  }
});

test('both five-button arcs fit narrow and short work areas with room for labels', () => {
  for (const [width, height, below] of [[430, CARE_HEIGHT, false], [300, 165, true], [300, 190, false]] as const) {
    const points = Array.from({ length: 5 }, (_, index) => careOrbit(index, width, below, height));
    assert.equal(points[2]!.y > points[0]!.y, below);
    for (const point of points) {
      assert.ok(point.x - 34 >= 0 && point.x + 34 <= width);
      assert.ok(point.y - 32 >= 0 && point.y + 58 <= height);
    }
    for (let index = 1; index < points.length; index++) {
      assert.ok(Math.hypot(points[index]!.x - points[index - 1]!.x, points[index]!.y - points[index - 1]!.y) >= (width < 360 ? 48 : 60));
    }
  }
});

test('Tiny scales only the creature, not care or speech UI or its stored position', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1080 };
  const tiny = { x: 700, y: 930, width: 150, height: 150 };
  const original = { ...tiny };
  const small = petUiBounds(tiny, area, 0.5, 64);
  const regular = petUiBounds({ x: 700, y: 780, width: 300, height: 300 }, area, 1, 64);
  assert.deepEqual(tiny, original);
  assert.equal(small.care.width, regular.care.width);
  assert.ok(small.care.height < regular.care.height);
  assert.equal(small.care.y + careOrbit(2, small.care.width, false, small.care.height, 0.5).y, tiny.y - 29);
  assert.equal(small.speech.width, regular.speech.width);
  assert.equal(small.speech.height, regular.speech.height);
  assert.equal(small.speechBelow, false);
});

test('popups clamp at every screen edge, negative displays and compact perches', () => {
  for (const area of [{ x: -1920, y: -300, width: 1920, height: 1080 }, { x: 100, y: 200, width: 300, height: 500 }]) {
    for (const x of [area.x, area.x + area.width - 150]) {
      for (const y of [area.y, area.y + area.height - 150]) {
        for (const top of [0, 64]) {
          const layout = petUiBounds({ x, y, width: 150, height: 150 }, area, 0.5, top);
          for (const popup of [layout.care, layout.speech]) {
            assert.ok(popup.x >= area.x && popup.y >= area.y);
            assert.ok(popup.x + popup.width <= area.x + area.width);
            assert.ok(popup.y + popup.height <= area.y + area.height);
          }
          assert.ok(layout.speechAnchor >= 18 && layout.speechAnchor <= layout.speech.width - 18);
          if (y === area.y) assert.equal(layout.speechBelow, true);
          if (top === 0 && y > area.y) assert.equal(layout.speechBelow, false);
        }
      }
    }
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { ballFlight, chooseActivity, focusDeadline, temperaments } from './activities.js';

test('a session accepts only the two durations or an explicit end', () => {
  assert.equal(focusDeadline(25, 200), 1_500_200);
  assert.equal(focusDeadline(50, 200), 3_000_200);
  assert.equal(focusDeadline(0, 200), 0);
  for (const invalid of [true, '25', -1, Infinity, 1]) assert.throws(() => focusDeadline(invalid, 0));
});

test('personalities weight spontaneous reactions without requiring care or a window', () => {
  assert.equal(chooseActivity('playful', false, 0.4), 'play');
  assert.equal(chooseActivity('sleepy', false, 0.4), 'rest');
  assert.equal(chooseActivity('affectionate', false, 0.4), 'purr');
  assert.ok(temperaments.independent.interval > temperaments.balanced.interval);
  assert.equal(chooseActivity('balanced', true, 0.2), 'peek');
  assert.equal(chooseActivity('balanced', true, 0.4), 'dangle');
  assert.equal(chooseActivity('balanced', false, 0.5), 'stretch');
  assert.equal(chooseActivity('balanced', false, 0.95), 'groom');
});

test('throws stay on the current display and land within reach at every scale', () => {
  const area = { x: -1440, y: -100, width: 1440, height: 900 };
  const from = { x: -720, y: -70 };
  for (const size of [150, 300, 450]) for (const target of [-1900, -340, 3000]) {
    for (let ms = 0; ms < 1200; ms += 30) {
      const ball = ballFlight(from, target, area, size, ms);
      assert.ok(ball.x >= area.x + 16 && ball.x <= -16 && ball.y >= area.y + 16 && ball.y <= 784);
      if (ms >= 950) assert.equal(ball.x, ball.destination + size / 2);
    }
  }
});

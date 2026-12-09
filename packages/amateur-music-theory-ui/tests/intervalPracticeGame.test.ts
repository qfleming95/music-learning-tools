import assert from 'node:assert/strict';
import test from 'node:test';
import { createIntervalPracticeGame, intervalPracticePoints } from '../src/intervalPracticeGame';

test('correct answers score 1,000 through 300 ms, decline linearly, and floor at 500', () => {
  assert.equal(intervalPracticePoints(0), 1000);
  assert.equal(intervalPracticePoints(300), 1000);
  assert.equal(intervalPracticePoints(1150), 750);
  assert.equal(intervalPracticePoints(2000), 500);
  assert.equal(intervalPracticePoints(8000), 500);
});

test('only live attempts score, and pausing excludes elapsed wall-clock time', () => {
  let now = 0;
  const game = createIntervalPracticeGame(() => now);
  assert.deepEqual(game.answer(true), { hearts: 5, score: 0 });

  game.openAttempt();
  now = 200;
  game.setPaused(true);
  now = 6200;
  assert.deepEqual(game.answer(true), { hearts: 5, score: 0 });
  game.setPaused(false);
  now = 6300;
  assert.deepEqual(game.answer(true), { hearts: 5, score: 1000 });
  assert.deepEqual(game.answer(true), { hearts: 5, score: 1000 });
});

test('wrong answers cost one heart each, zero hearts ends the run, and restart restores all five', () => {
  const game = createIntervalPracticeGame(() => 0);
  for (let hearts = 4; hearts >= 0; hearts--) {
    game.openAttempt();
    assert.deepEqual(game.answer(false), { hearts, score: 0 });
    assert.deepEqual(game.answer(false), { hearts, score: 0 });
  }
  game.openAttempt();
  assert.deepEqual(game.answer(true), { hearts: 0, score: 0 });
  assert.deepEqual(game.reset(), { hearts: 5, score: 0 });
  game.openAttempt();
  assert.deepEqual(game.answer(true), { hearts: 5, score: 1000 });
});

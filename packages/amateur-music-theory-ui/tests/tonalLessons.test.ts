import { accompaniment, nearestChoice, pitchY } from '../src/homeMusic';
import assert from 'node:assert/strict';
import test from 'node:test';
import { activities, degree, scales } from '../src/tonalLessons';
import { getSectionPreview } from '../src/lessonPreviews';

test('tonal activities keep the home degree independent of the scale and expose playable previews', () => {
  for (const activity of activities.values()) {
    assert.ok(getSectionPreview(activity.id)?.notes.length);
    for (const round of activity.rounds) {
      if (activity.mode === 'home' || activity.mode === 'center') {
        assert.equal(round.answers, round.home ?? '1');
        assert.ok((round.choices ?? '1234567').includes(round.answers));
      }
      if (activity.mode === 'degree') assert.equal(round.answers, degree(round.melody.slice(-1)));
    }
  }
  assert.equal(scales.C[5].label, 'A4');
  assert.equal(degree('8'), '1');
});

test('tonal translation preserves every interval and resolutions move one scale step', () => {
  for (const { mode, rounds } of activities.values()) {
    for (const round of rounds) {
      if (mode === 'translate') {
        assert.equal('1' + round.answers, round.melody);
        for (const digit of round.melody) {
          const i = Number(digit) - 1;
          assert.equal(scales.F[i].midi - scales.C[i].midi, 5);
        }
      }
      if (mode === 'resolve') {
        for (const answer of round.answers) {
          assert.equal(Math.abs(Number(answer) - Number(round.melody.slice(-1))), 1);
        }
      }
    }
  }
  assert.equal(activities.get('where-next')!.rounds[1].answers, '13');
});

test('dragging snaps to available pitches even across uneven diatonic steps', () => {
  for (const round of activities.get('finding-home')!.rounds) {
    for (const p of round.choices!) assert.equal(nearestChoice(round.choices!, pitchY(p)), p);
  }
  assert.equal(nearestChoice('13', pitchY('4')), '3');
  assert.equal(nearestChoice('1234567', 1), '1');
  assert.equal(nearestChoice('1234567', 0), '7');
});

test('Find Home gradually expands choices and removes cadence cues as listening gets harder', () => {
  const tunes = activities.get('find-home')!.rounds;
  assert.deepEqual(tunes.map(t => t.choices!.length), [2,2,2,3,3,3,7,7,7,7,7,7]);
  for (const { melody, answers } of tunes.slice(-3)) {
    assert.notEqual(degree(melody[0]), answers);
    assert.notEqual(degree(melody.slice(-1)), answers);
    const [root] = accompaniment(answers, 0, melody.length, true);
    assert.equal(root % 12, scales.C[Number(answers) - 1].midi % 12);
    assert.deepEqual(accompaniment(answers, melody.length - 1, melody.length, true), []);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createLessonProgress, lessonProgressKey } from '../src/lessonProgress';

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

test('attempts and completion persist independently across sessions', (t) => {
  const storage = createStorage();
  const progress = createLessonProgress(() => storage);
  const firstAttempt = Date.UTC(2026, 0, 1);
  const secondAttempt = Date.UTC(2026, 0, 2);
  const completedAt = Date.UTC(2026, 0, 3);
  const review = Date.UTC(2026, 0, 4);
  const now = t.mock.method(Date, 'now', () => firstAttempt);
  assert.deepEqual(progress.read(), {});

  progress.recordAttempt('1.1');
  assert.deepEqual(createLessonProgress(() => storage).read()['1.1'], {
    completed: false, lastAttemptedAt: firstAttempt,
  });

  now.mock.mockImplementation(() => secondAttempt);
  progress.recordAttempt('1.1');
  now.mock.mockImplementation(() => completedAt);
  progress.complete('1.1');
  progress.complete('1.1');
  assert.deepEqual(progress.read()['1.1'], { completed: true, lastAttemptedAt: secondAttempt });

  now.mock.mockImplementation(() => review);
  progress.recordAttempt('1.1');
  assert.deepEqual(createLessonProgress(() => storage).read(), {
    '1.1': { completed: true, lastAttemptedAt: review },
  });
});

test('clear removes only Amateur Music Theory completion and attempt history', () => {
  const storage = createStorage();
  storage.setItem('other-tool', 'preserve');
  const progress = createLessonProgress(() => storage);
  progress.complete('2.1');
  progress.recordAttempt('1.1');
  progress.clear();
  assert.deepEqual(progress.read(), {});
  assert.deepEqual(createLessonProgress(() => storage).read(), {});
  assert.equal(storage.getItem(lessonProgressKey), null);
  assert.equal(storage.getItem('other-tool'), 'preserve');
});

test('malformed saved progress does not prevent completion or clearing', () => {
  const storage = createStorage();
  storage.setItem(lessonProgressKey, '{broken');
  const progress = createLessonProgress(() => storage);
  assert.deepEqual(progress.read(), {});
  progress.complete('1.2');
  assert.deepEqual(createLessonProgress(() => storage).read()['1.2'], { completed: true, lastAttemptedAt: null });
  progress.clear();
  assert.deepEqual(progress.read(), {});
});

test('unavailable storage retains session progress and allows clearing', () => {
  const progress = createLessonProgress(() => { throw new Error('blocked'); });
  progress.complete('1.1');
  progress.recordAttempt('1.2');
  assert.equal(progress.read()['1.1']?.completed, true);
  assert.equal(typeof progress.read()['1.2']?.lastAttemptedAt, 'number');
  progress.clear();
  assert.deepEqual(progress.read(), {});
});

test('failed writes do not overwrite new session completion with stale storage', () => {
  const progress = createLessonProgress(() => ({
    getItem: () => '["1.1"]',
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('blocked'); },
  }));
  progress.complete('1.2');
  assert.deepEqual(Object.keys(progress.read()), ['1.1', '1.2']);
  progress.clear();
  assert.deepEqual(progress.read(), {});
});

test('legacy completions migrate without invented attempt dates and external changes are read', () => {
  const storage = createStorage();
  const progress = createLessonProgress(() => storage);
  storage.setItem(lessonProgressKey, '["1.1", null, 5, "1.1", "1.2", "1.3", "1.4", "2.1"]');
  const completed = { completed: true, lastAttemptedAt: null };
  const migrated = { '1.1': completed, '1.2': completed, '1.3': completed, '1.4': completed, '1.5': completed, '1.6': completed, '2.1': completed };
  assert.deepEqual(progress.read(), migrated);
  progress.complete('1.1');
  assert.deepEqual(createLessonProgress(() => storage).read(), migrated);
  progress.recordAttempt('1.1');
  assert.deepEqual(createLessonProgress(() => storage).read()['2.1'], completed);
  storage.removeItem(lessonProgressKey);
  assert.deepEqual(progress.read(), {});
});

test('saved interval attempts follow Lesson 1.4 while the new Lesson 1.3 tracks its own progress', () => {
  const storage = createStorage();
  const intervalAttempt = { completed: false, lastAttemptedAt: 123 };
  storage.setItem(lessonProgressKey, JSON.stringify({ '1.3': intervalAttempt }));
  const progress = createLessonProgress(() => storage);
  assert.deepEqual(progress.read(), { '1.4': intervalAttempt });
  progress.complete('1.3');
  assert.deepEqual(createLessonProgress(() => storage).read(), {
    '1.3': { completed: true, lastAttemptedAt: null },
    '1.4': intervalAttempt,
  });
});

test('Harmony progress follows the interval lessons when the chords placeholder is inserted', () => {
  const storage = createStorage();
  const fourths = { completed: true, lastAttemptedAt: 123 };
  const sixths = { completed: false, lastAttemptedAt: 456 };
  storage.setItem(lessonProgressKey, JSON.stringify({ curriculumVersion: 2, '3.2': fourths, '3.3': sixths }));
  const progress = createLessonProgress(() => storage);
  assert.deepEqual(progress.read(), { '3.3': fourths, '3.4': sixths });
  progress.complete('3.4');
  assert.deepEqual(createLessonProgress(() => storage).read(), {
    '3.3': fourths,
    '3.4': { ...sixths, completed: true },
  });
});

test('legacy completion of the full seconds lesson applies to both split lessons', () => {
  const storage = createStorage();
  const completed = { completed: true, lastAttemptedAt: 123 };
  storage.setItem(lessonProgressKey, JSON.stringify({ curriculumVersion: 3, '1.4': completed }));
  assert.deepEqual(createLessonProgress(() => storage).read(), {
    '1.4': completed,
    '1.5': { completed: true, lastAttemptedAt: null },
    '1.6': { completed: true, lastAttemptedAt: null },
  });

  const freshStorage = createStorage();
  const currentProgress = createLessonProgress(() => freshStorage);
  currentProgress.complete('1.4');
  assert.equal(currentProgress.read()['1.5'], undefined);
});

test('existing 1.5 completion covers the game, but new completions are separate', () => {
  const storage = createStorage();
  storage.setItem(lessonProgressKey, JSON.stringify({
    curriculumVersion: 4, '1.5': { completed: true, lastAttemptedAt: 123 },
  }));
  const progress = createLessonProgress(() => storage);
  assert.deepEqual(progress.read()['1.6'], { completed: true, lastAttemptedAt: null });
  progress.clear();
  progress.complete('1.5');
  assert.equal(progress.read()['1.6'], undefined);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { lessonHref, parseLessonRoute } from '../src/lessonRoute';
import { getLessonEntryStep, lessonDefinitions, pitchGridMusicalIntro } from '../src/lessons';

test('every preview link resolves to the matching lesson step', () => {
  for (const lesson of lessonDefinitions) {
    for (const [index, section] of lesson.sections.entries()) {
      const route = parseLessonRoute(lessonHref(lesson.code, section.id));
      assert.equal(route.type, 'lesson');
      assert.equal(route.lessonCode, lesson.code);
      assert.equal(getLessonEntryStep(lesson, route.sectionId), index + 1);
    }
  }
});

test('lesson links default to the beginning, including musical introductions', () => {
  const [pitchGrid, namingPitches] = lessonDefinitions;
  const introRoute = parseLessonRoute(lessonHref(pitchGrid.code, pitchGridMusicalIntro.id));
  assert.equal(introRoute.type, 'lesson');
  assert.equal(getLessonEntryStep(pitchGrid, introRoute.sectionId), 0);

  for (const [lesson, defaultStep] of [[pitchGrid, 0], [namingPitches, 0]] as const) {
    const route = parseLessonRoute(lessonHref(lesson.code));
    assert.equal(route.type, 'lesson');
    assert.equal(getLessonEntryStep(lesson, route.sectionId), defaultStep);
    assert.equal(getLessonEntryStep(lesson, 'unknown-segment'), defaultStep);
  }
});

test('renumbered lessons keep old section links and malformed URLs return to the portal', () => {
  assert.deepEqual(parseLessonRoute('#/lesson/1.3'), { type: 'lesson', lessonCode: '1.3', sectionId: undefined });
  assert.deepEqual(parseLessonRoute('#/lesson/1.4'), { type: 'lesson', lessonCode: '1.4', sectionId: undefined });
  assert.deepEqual(parseLessonRoute('#/lesson/1.2/accidentals'), {
    type: 'lesson', lessonCode: '1.3', sectionId: 'accidentals',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/1.3/interval-practice'), {
    type: 'lesson', lessonCode: '1.6', sectionId: 'interval-practice',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/1.5/interval-practice'), {
    type: 'lesson', lessonCode: '1.6', sectionId: 'interval-practice',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/1.4/major-seconds'), {
    type: 'lesson', lessonCode: '1.5', sectionId: 'major-seconds',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/1.4/scale-pattern'), {
    type: 'lesson', lessonCode: '2.1', sectionId: 'scale-pattern',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/3.2/perfect-fourths'), {
    type: 'lesson', lessonCode: '3.3', sectionId: 'perfect-fourths',
  });
  assert.deepEqual(parseLessonRoute('#/lesson/3.3/sixths'), {
    type: 'lesson', lessonCode: '3.4', sectionId: 'sixths',
  });
  assert.deepEqual(parseLessonRoute('#/portal'), { type: 'portal' });
  assert.deepEqual(parseLessonRoute('#/lesson/2.1/%'), { type: 'portal' });
});

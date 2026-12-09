import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import type { Component } from 'svelte';
import { fullRowData } from '@mlt/pitch-data';
import { lessonDefinitions } from '../src/lessons';
import {
  intervalPlans, intervalPitchRange, intervalPrompt, intervalAnswerPitch,
  isIntervalPlacementCorrect, getIntervalSeekTarget, getIntervalCheckpoint,
  displayIntervalPitch, speakIntervalPitch,
  createIntervalExampleNotes, getIntervalPlaybackNotes, getIntervalPlaybackGroups,
  type IntervalQuestion, type IntervalStep,
} from '../src/lesson13Intervals';

const questions = (id: string) => intervalPlans[id].cues.flatMap(cue => cue.steps)
  .filter((step): step is Extract<IntervalStep, { kind: 'question' }> => step.kind === 'question')
  .map(step => step.question);

test('The seconds lessons and practice game keep all nine sections seekable', () => {
  const minor = lessonDefinitions.find(lesson => lesson.code === '1.4')!;
  const major = lessonDefinitions.find(lesson => lesson.code === '1.5')!;
  const game = lessonDefinitions.find(lesson => lesson.code === '1.6')!;
  assert.equal(minor.title, 'Intervals: Minor 2nds');
  assert.equal(major.title, 'Intervals: Major 2nds');
  assert.equal(game.title, 'Practice: Unisons, Minor 2nds, Major 2nds');
  assert.deepEqual(Object.keys(intervalPlans), [...minor.sections, ...major.sections, ...game.sections].map(section => section.id));
  assert.deepEqual(minor.sections.map(section => section.code), Array.from({ length: 5 }, (_, i) => `1.4.${i + 1}`));
  assert.deepEqual(major.sections.map(section => section.code), ['1.5.1', '1.5.2', '1.5.3']);
  assert.deepEqual(game.sections.map(section => [section.code, section.id]), [['1.6.1', 'interval-practice']]);
  assert.equal(major.sections[0].id, 'major-seconds');
  for (const plan of Object.values(intervalPlans)) {
    assert.equal(new Set(plan.cues.map(cue => cue.id)).size, plan.cues.length);
    for (const cue of plan.cues) {
      assert.equal(new Set(cue.steps.map(step => step.id)).size, cue.steps.length);
      assert.deepEqual(cue.actions!.map(action => action.id), cue.steps.map(step => step.id));
      assert.ok(cue.prompt || cue.steps.every(step => step.kind === 'finish' && !step.text),
        'a Segment without narration must be a silent completion');
      for (const action of cue.actions!) assert.ok(getIntervalSeekTarget(plan, cue.id, action.id));
    }
  }
});

test('the opening demonstrates the same pitches both directly above and in another column', () => {
  const cues = intervalPlans['interval-introduction'].cues;
  const successive = cues.find(cue => cue.id === 'different-times')!;
  const simultaneous = cues.find(cue => cue.id === 'same-time')!;
  const firstPair = successive.steps.find(step => step.kind === 'setup')!;
  const secondPair = simultaneous.steps.find(step => step.kind === 'setup')!;
  assert.equal(firstPair.together, false);
  assert.equal(secondPair.together, true);
  assert.deepEqual(firstPair.pitches, secondPair.pitches);
  assert.equal(successive.steps.find(step => step.kind === 'play')!.together, false);
  assert.equal(simultaneous.steps.find(step => step.kind === 'play')!.together, true);
});

test('the successive pair stays visible when the simultaneous pair is added and when seeking', () => {
  const plan = intervalPlans['interval-introduction'];
  const before = getIntervalCheckpoint(plan, 1, 2).notes;
  assert.equal(before.length, 2);
  for (const [cueIndex, stepIndex] of [[2, 1], [2, 2], [3, 0]]) {
    const notes = getIntervalCheckpoint(plan, cueIndex, stepIndex).notes;
    assert.equal(notes.length, 4);
    assert.deepEqual(notes.slice(0, 2), before);
    assert.equal(new Set(notes.map(note => note.id)).size, 4);
    assert.equal(notes[2].leftPercent, notes[3].leftPercent);
    assert.ok(notes[2].leftPercent > notes[1].leftPercent);
  }
  const setup = plan.cues[2].steps[0];
  assert.equal(setup.kind, 'setup');
  if (setup.kind === 'setup') {
    const notes = createIntervalExampleNotes(setup, before);
    assert.deepEqual(createIntervalExampleNotes(setup, notes), notes, 'replaying setup must keep stable identities');
  }
});

test('1.4.1.c slides in the simultaneous pair before the explanation and playback', () => {
  const plan = intervalPlans['interval-introduction'];
  const cue = plan.cues[2];
  assert.deepEqual(cue.steps.map(step => step.kind), ['setup', 'say', 'play']);
  assert.equal(cue.steps[0].kind === 'setup' && cue.steps[0].slideIn, true);
  assert.equal(cue.steps[1].kind === 'say' && cue.steps[1].text, 'Or they can be at the same time.');
  assert.equal(getIntervalSeekTarget(plan, 'same-time', 'distance'), null);
  const step = cue.steps[2];
  assert.equal(step.kind, 'play');
  if (step.kind === 'play') {
    const notes = getIntervalCheckpoint(plan, 2, 2).notes;
    const sounded = getIntervalPlaybackNotes(notes, step.exampleId);
    assert.equal(sounded.length, 2);
    assert.ok(sounded.every(note => note.id.startsWith('same-time-')));
  }
});

test('1.4.1.d.1 replays both pairs as one timeline before its new narration', () => {
  const plan = intervalPlans['interval-introduction'];
  const finish = plan.cues[3].steps[0];
  assert.equal(finish.kind, 'finish');
  if (finish.kind === 'finish') {
    assert.equal(finish.text, "Let's learn the names of the smallest intervals.");
    assert.equal(finish.replay, 'visible');
  }
  const notes = getIntervalCheckpoint(plan, 3, 0).notes;
  for (const columns of [20, 28]) {
    const groups = getIntervalPlaybackGroups(notes, columns);
    assert.deepEqual(groups.map(group => group.map(note => note.midi)), [[60], [64], [60, 64]]);
    assert.equal(new Set(groups.flat().map(note => note.id)).size, 4);
  }
});

test('1.4.3 keeps the same simultaneous pair while F moves below E to D sharp', () => {
  const plan = intervalPlans['minor-seconds'];
  const above = plan.cues.findIndex(cue => cue.id === 'above');
  const below = plan.cues.findIndex(cue => cue.id === 'below');
  const previous = getIntervalCheckpoint(plan, above, plan.cues[above].steps.length).notes;
  const move = getIntervalSeekTarget(plan, 'below', 'move')!;
  const before = getIntervalCheckpoint(plan, below, move.stepIndex).notes;
  assert.deepEqual(before, previous, 'the second segment must not reset pitches or columns');
  assert.deepEqual(before.map(note => note.label), ['E4', 'F4']);

  const after = getIntervalCheckpoint(plan, below, move.stepIndex + 1).notes;
  assert.deepEqual(after[0], before[0], 'E stays fixed');
  assert.deepEqual(after[1], { ...before[1], midi: 63, label: 'D#4' });
  assert.deepEqual(after.map(note => note.id), before.map(note => note.id));
  for (const cue of [plan.cues[above], plan.cues[below]]) {
    const playback = cue.steps.find(step => step.kind === 'play')!;
    assert.equal(playback.together, true);
  }
  for (const columns of [20, 28]) {
    for (const notes of [before, after]) {
      const groups = getIntervalPlaybackGroups(notes, columns);
      assert.equal(groups.length, 1, 'both notes remain in the same time column');
      assert.equal(groups[0].length, 2);
    }
  }
});

test('the lesson uses pitches throughout its teaching language', () => {
  assert.doesNotMatch(JSON.stringify(intervalPlans), /pitch steps?|semitones?/i);
  for (const plan of Object.values(intervalPlans)) {
    for (const cue of plan.cues) for (const step of cue.steps) {
      if (step.kind === 'question') {
        assert.doesNotMatch(intervalPrompt(step.question, true), /2nd/);
        assert.doesNotMatch(intervalPrompt(step.question), /pitch steps?|semitones?/i);
      }
    }
  }
});

test('only the first question of 1.4.4 introduces Now you try', () => {
  for (const [id, plan] of Object.entries(intervalPlans)) {
    const steps = plan.cues.flatMap(cue => cue.steps).filter(step => step.kind === 'question');
    for (const [index, step] of steps.entries()) {
      assert.equal(step.introduction, id === 'minor-seconds-above' && index === 0 ? 'Now you try.' : undefined);
    }
  }
  assert.match(intervalPlans['minor-seconds-above'].cues[0].prompt!, /^Now you try\. Place a note above E4/);
});

test('directional practice accepts every time column and rejects the opposite direction', () => {
  for (const [id, distance, direction] of [
    ['minor-seconds-above', 1, 'above'], ['minor-seconds-below', 1, 'below'],
    ['major-seconds-above', 2, 'above'], ['major-seconds-below', 2, 'below'],
  ] as const) {
    const practice = questions(id);
    assert.equal(practice.length, 3);
    for (const question of practice) {
      assert.equal(question.distance, distance);
      assert.equal(question.direction, direction);
      const sign = direction === 'above' ? 1 : -1;
      for (const leftPercent of [1, 20, 32, 50, 64, 99]) {
        assert.equal(isIntervalPlacementCorrect(question, { midi: question.reference.midi + sign * distance, leftPercent }), true);
        assert.equal(isIntervalPlacementCorrect(question, { midi: question.reference.midi - sign * distance, leftPercent }), false);
        assert.equal(isIntervalPlacementCorrect(question, { midi: question.reference.midi, leftPercent }), false);
      }
    }
  }
});

test('Lesson 1.5 and the seconds game use short practice prompts', () => {
  for (const direction of ['above', 'below']) {
    for (const question of questions(`major-seconds-${direction}`)) {
      assert.equal(intervalPrompt(question), `Place a note a major 2nd ${direction}.`);
      assert.equal(intervalPrompt(question, true), `Place a note a major second ${direction}.`);
    }
  }
  const game = questions('interval-practice').slice(0, 3);
  assert.deepEqual(game.map(question => intervalPrompt(question)), [
    'At a unison, place a pitch.',
    'A minor 2nd above, place a pitch.',
    'A major 2nd above, place a pitch.',
  ]);
  assert.deepEqual(game.map(question => intervalPrompt(question, true)), [
    'At a unison, place a pitch.',
    'A minor second above, place a pitch.',
    'A major second above, place a pitch.',
  ]);
});

test('the game practices unisons and seconds above, then below, in any column', () => {
  const game = questions('interval-practice');
  assert.deepEqual(game.slice(0, 6).map(question => [question.gamePhase, question.distance, question.direction]), [
    ['Above', 0, 'either'], ['Above', 1, 'above'], ['Above', 2, 'above'],
    ['Below', 0, 'either'], ['Below', 1, 'below'], ['Below', 2, 'below'],
  ]);
  for (const question of game.slice(0, 6)) {
    const answer = intervalAnswerPitch(question);
    for (const leftPercent of [5, 32, 64, 95]) {
      assert.equal(isIntervalPlacementCorrect(question, { midi: answer.midi, leftPercent }), true);
      if (question.distance !== 0) {
        const opposite = 2 * question.reference.midi - answer.midi;
        assert.equal(isIntervalPlacementCorrect(question, { midi: opposite, leftPercent }), false);
      }
    }
  }
});

test('the final phase checks earlier columns or exact alignment as requested', () => {
  const plan = intervalPlans['interval-practice'];
  const final = questions('interval-practice').slice(6);
  assert.deepEqual(final.map(question => [question.distance, question.direction, question.columnPlacement?.relation]), [
    [0, 'either', 'before'], [1, 'either', 'before'], [2, 'either', 'before'],
    [1, 'above', 'same'], [2, 'below', 'same'],
  ]);
  assert.equal(intervalPrompt(final[1]), 'Before the current note, place a note a minor 2nd away.');
  assert.equal(intervalPrompt(final[3]), 'Directly above the current note, place a note a minor 2nd away.');
  assert.equal(intervalPrompt(final[4]), 'Directly below the current note, place a note a major 2nd away.');
  for (const [index, question] of final.entries()) {
    const target = getIntervalSeekTarget(plan, `question-${index + 7}`, 'correct')!;
    const restored = getIntervalCheckpoint(plan, target.cueIndex, target.stepIndex + 1).notes.find(note => note.id === 'answer')!;
    for (const columns of [20, 28]) {
      assert.equal(isIntervalPlacementCorrect(question, restored, columns), true);
      for (const leftPercent of [25, 50, 75]) {
        const expected = question.columnPlacement?.relation === 'before' ? leftPercent < 50 : leftPercent === 50;
        assert.equal(isIntervalPlacementCorrect(question, { ...restored, leftPercent }, columns), expected);
      }
      const opposite = 2 * question.reference.midi - restored.midi;
      assert.equal(isIntervalPlacementCorrect(question, { ...restored, midi: opposite }, columns), question.direction === 'either');
    }
  }
});

test('answers are in the displayed gamut and spell seconds across accidentals and octave boundaries', () => {
  const examples = [
    ['minor-seconds-above', ['F4', 'C5', 'Db4']],
    ['minor-seconds-below', ['E4', 'B4', 'C4']],
    ['major-seconds-above', ['F#4', 'D4', 'A4']],
    ['major-seconds-below', ['D4', 'E4', 'G4']],
  ] as const;
  const naturalClasses: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  for (const [id, expected] of examples) {
    assert.deepEqual(questions(id).map(question => intervalAnswerPitch(question).label), expected);
  }
  for (const plan of Object.values(intervalPlans)) {
    for (const cue of plan.cues) for (const step of cue.steps) {
      if (step.kind !== 'question') continue;
      const question = step.question;
      for (const direction of question.direction === 'either' ? [-1, 1] : [question.direction === 'above' ? 1 : -1]) {
        const answer = intervalAnswerPitch(question, question.reference.midi + direction * question.distance);
        assert.ok(answer.midi >= intervalPitchRange.lowMidi && answer.midi <= intervalPitchRange.highMidi);
        assert.ok(fullRowData.some(row => row.midi === answer.midi));
        const [, letter, accidental, octave] = /^([A-G])([b#]?)(\d+)$/.exec(answer.label)!;
        const namedMidi = (Number(octave) + 1) * 12 + naturalClasses[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
        assert.equal(namedMidi, answer.midi);
      }
    }
  }
  assert.equal(displayIntervalPitch('Db4'), 'D♭4');
  assert.equal(speakIntervalPitch('F#4').trim().replace(/\s+/g, ' '), 'F sharp 4');
});

test('invalid pitch placements cannot complete a question', () => {
  const question: IntervalQuestion = { reference: { midi: 60, label: 'C4' }, distance: 1, direction: 'either' };
  for (const placement of [
    { midi: 60.5, leftPercent: 50 }, { midi: NaN, leftPercent: 50 },
    { midi: 61, leftPercent: NaN }, { midi: 61, leftPercent: Infinity },
    { midi: 61, leftPercent: -1 }, { midi: 61, leftPercent: 101 },
    { midi: intervalPitchRange.lowMidi - 1, leftPercent: 50 },
  ]) assert.equal(isIntervalPlacementCorrect(question, placement), false);
});

test('the chart renders the requested rows and merged interval-name cells at each stage', async () => {
  // Verify semantic output in Node; no browser or visual capture is involved.
  const source = await readFile(new URL('../src/IntervalReferenceChart.svelte', import.meta.url), 'utf8');
  const compiled = compile(source, { filename: 'IntervalReferenceChart.svelte', generate: 'server' }).js.code;
  const resolved = compiled.replace(/(["'])(svelte(?:\/[^"']+)?|@mlt\/lesson-kit)\1/g,
    (_match, _quote, name) => JSON.stringify(import.meta.resolve(name)));
  const { default: Chart } = await import(`data:text/javascript;base64,${Buffer.from(resolved).toString('base64')}`) as {
    default: Component<{ level: 0 | 1 | 2 }>;
  };
  for (const level of [0, 1, 2] as const) {
    const html = render(Chart, { props: { level } }).body;
    const distances = [...html.matchAll(/<span\b[^>]*class="distance[^"\n]*"[^>]*>(\d)<\/span>/g)].map(match => Number(match[1]));
    assert.deepEqual(distances, level === 2 ? [2, 1, 0] : level === 1 ? [1, 0] : [0]);
    assert.match(html, /Distance/);
    assert.match(html, /Interval Name/);
    assert.match(html, /aria-colspan="2"[^>]*>unison/);
    assert.equal(html.includes('minor 2nd'), level >= 1);
    assert.equal(html.includes('major 2nd'), level === 2);
    if (level > 0) assert.match(html, new RegExp(`aria-rowspan="${level}"[^>]*>2nd`));
  }
});

test('1.5 opens with a distance bracket and a one-pitch review before introducing major seconds', () => {
  const plan = intervalPlans['major-seconds'];
  const opening = plan.cues.slice(0, 3).flatMap(cue => cue.steps);
  assert.deepEqual(opening.filter(step => step.kind === 'say').map(step => step.text), [
    "Let's review.",
    'The distance between two notes is an interval.',
    "If a note moves one pitch away, it's a minor second.",
    "Now, let's introduce a new interval.",
    'If a note moves two pitches away, we call it a major second.',
    'A major second has a distance of two pitches.',
  ]);
  const definition = getIntervalSeekTarget(plan, 'review-interval', 'definition')!;
  assert.equal(opening[1].kind === 'setup' && opening[1].slideIn, true);
  assert.equal(opening[2].kind === 'say' && opening[2].showDistanceBracket, true);
  assert.deepEqual(getIntervalCheckpoint(plan, definition.cueIndex, definition.stepIndex).notes.map(note => note.label), ['E4', 'F4']);
  const minorPlayback = getIntervalSeekTarget(plan, 'review-minor-second', 'listen')!;
  assert.deepEqual(getIntervalCheckpoint(plan, minorPlayback.cueIndex, minorPlayback.stepIndex - 1).notes.map(note => note.label), ['E4', 'E4']);
  assert.deepEqual(getIntervalCheckpoint(plan, minorPlayback.cueIndex, minorPlayback.stepIndex).notes.map(note => note.label), ['E4', 'F4']);
});

test('chart rows progress from unison to minor and major seconds and restore correctly on seek', () => {
  assert.deepEqual(Object.values(intervalPlans).map(plan => plan.initialChart), [0, 0, 0, 1, 1, 1, 2, 2, 2]);
  for (const [id, before, after] of [['minor-seconds', 0, 1], ['major-seconds', 1, 2]] as const) {
    const plan = intervalPlans[id];
    const target = getIntervalSeekTarget(plan, 'above', id === 'major-seconds' ? 'move' : 'chart')!;
    const checkpoint = getIntervalCheckpoint(plan, target.cueIndex, target.stepIndex);
    assert.equal(checkpoint.chartLevel, before);
    const taught = getIntervalCheckpoint(plan, target.cueIndex, target.stepIndex + 1);
    assert.equal(Math.abs(taught.notes[0].midi - taught.notes[1].midi), after);
    assert.equal(taught.chartLevel, after);
    if (id === 'major-seconds') assert.equal(target.stepIndex, 3, 'show the major row in 1.5.1.c.4');
  }
});

test('E4 anchors both major-second demonstrations and opens each practice block', () => {
  const plan = intervalPlans['major-seconds'];
  for (const [id, neighbor] of [['above', 'F#4'], ['below', 'D4']]) {
    const playback = getIntervalSeekTarget(plan, id, 'listen')!;
    const pair = getIntervalCheckpoint(plan, playback.cueIndex, playback.stepIndex).notes;
    assert.deepEqual(pair.map(note => note.label), ['E4', neighbor]);
  }
  for (const id of ['major-seconds-above', 'major-seconds-below', 'interval-practice']) {
    assert.equal(questions(id)[0].reference.label, 'E4');
  }
});

test('the chart stays hidden until 1.4.2.a.4 and remains visible at later checkpoints', () => {
  const introduction = intervalPlans['interval-introduction'];
  for (let cueIndex = 0; cueIndex < introduction.cues.length; cueIndex++) {
    const cue = introduction.cues[cueIndex];
    for (let stepIndex = 0; stepIndex <= cue.steps.length; stepIndex++) {
      assert.equal(getIntervalCheckpoint(introduction, cueIndex, stepIndex).chartVisible, false);
    }
  }
  const unison = intervalPlans.unison;
  const entrance = getIntervalSeekTarget(unison, 'same-pitch', 'chart')!;
  assert.deepEqual(entrance, { cueIndex: 0, stepIndex: 3, branch: 'normal' });
  for (let stepIndex = 0; stepIndex <= entrance.stepIndex; stepIndex++) {
    assert.equal(getIntervalCheckpoint(unison, 0, stepIndex).chartVisible, false);
  }
  assert.equal(getIntervalCheckpoint(unison, 0, entrance.stepIndex + 1).chartVisible, true);
  for (let cueIndex = 1; cueIndex < unison.cues.length; cueIndex++) {
    assert.equal(getIntervalCheckpoint(unison, cueIndex, 0).chartVisible, true);
  }
  for (const [id, plan] of Object.entries(intervalPlans)) {
    if (id === 'interval-introduction' || id === 'unison') continue;
    assert.equal(getIntervalCheckpoint(plan, 0, 0).chartVisible, true, id);
  }
});

test('retry and correct checkpoints recreate the question while later replay includes prior answers', () => {
  const plan = intervalPlans['minor-seconds-above'];
  for (const branch of ['retry', 'correct'] as const) {
    const target = getIntervalSeekTarget(plan, 'question-2', branch)!;
    assert.deepEqual(target, { cueIndex: 1, stepIndex: 0, branch });
    assert.equal(getIntervalCheckpoint(plan, target.cueIndex, target.stepIndex).completed.length, 1);
  }
  assert.equal(getIntervalCheckpoint(plan, 3, 0).completed.length, 3);
  assert.equal(getIntervalSeekTarget(plan, 'question-1', 'missing'), null);
  assert.equal(getIntervalSeekTarget(plan, 'missing'), null);
  for (const plan of Object.values(intervalPlans)) {
    for (const cue of plan.cues) for (const step of cue.steps) {
      const target = getIntervalSeekTarget(plan, cue.id, step.id)!;
      const checkpoint = getIntervalCheckpoint(plan, target.cueIndex, target.stepIndex);
      if (step.kind === 'move') assert.equal(checkpoint.notes.length, 2);
      if (step.kind === 'play') assert.equal(getIntervalPlaybackNotes(checkpoint.notes, step.exampleId).length, 2);
    }
  }
});

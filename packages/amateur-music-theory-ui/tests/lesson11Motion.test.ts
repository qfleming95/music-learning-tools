import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { comparisonFinishActions, comparisonFinishCheckpoint } from '../src/lesson11MotionPlan';
import { highIntroToneNotes, highIntroMelody, lowIntroMelody, lowIntroColumns, lowIntroToneNotes } from '../src/lesson11PitchData';
import { linesSpacesCues, getLinesSpacesCheckpoint } from '../src/linesSpacesCues';

// Execute the scene's actual sequencing functions with audio/DOM boundaries
// injected. This checks teaching order and cancellation without a browser.
const component = await readFile(new URL('../src/PitchLesson112HighLow.svelte', import.meta.url), 'utf8');
const matchComponent = await readFile(new URL('../src/PitchLesson114MatchPitch.svelte', import.meta.url), 'utf8');
function componentScript(source: string) {
  const script = source.split('<script lang="ts">')[1].split('</script>')[0];
  return ts.createSourceFile('scene.ts', script, ts.ScriptTarget.Latest, true);
}
const highLowScript = componentScript(component);
const matchScript = componentScript(matchComponent);
function sequencingFunction(name: string, environment: Record<string, unknown>, helpers: string[] = [], script = highLowScript) {
  const declarations = [name, ...helpers].map(id => {
    const declaration = script.statements.find(item => ts.isFunctionDeclaration(item) && item.name?.text === id);
    assert.ok(declaration, `Missing scene function ${id}`);
    return declaration.getText(script);
  }).join('\n');
  const javascript = ts.transpileModule(declarations, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  return runInNewContext(`${javascript}\n${name}`, environment) as (...args: unknown[]) => Promise<void>;
}

function finishEnvironment() {
  const events: string[] = [];
  let valid = true;
  const motion = {
    comparisonExiting: false,
    set gridHidden(value: boolean) { if (value) events.push('hide-grid'); },
  };
  const environment: Record<string, unknown> = {
    intervalToneWaveform: "triangle", comparisonFinishActions, comparisonFinishCheckpoint,
    section: { code: '1.1.3' }, comparisonPairs: Array(7), motion,
    settledComparisonNotes: Array.from({ length: 14 }, (_, i) => ({ id: `note-${i}`, rowIndex: i })),
    isCurrentSequence: () => valid,
    getFrequencyForRow: (row: number) => row + 1,
    getComparisonRegion: () => 'lower',
    playTone: async (frequency: number) => { events.push(`play:${frequency}`); },
    waitMs: async () => { if (motion.comparisonExiting) events.push('exit'); },
    tick: async () => {},
    mark: (_cue: string, action: string) => { events.push(`action:${action}`); },
    moveComparisonAvatar: async (centered: boolean, _token: number, instant: boolean) => {
      events.push(`avatar:${centered ? 'center' : 'return'}${instant ? ':restore' : ''}`);
    },
    say: async (text: string) => { events.push(`speech:${text}`); },
    lessonScreenSlideMs: 650, lessonPacing: { afterCelebrationMs: 650 },
    inspector: { status: () => {} },
    onComparisonComplete: () => { events.push('advance'); },
  };
  return { environment, motion, events, cancel: () => { valid = false; } };
}

test('comparison ending plays all seven pairs, exits once, hides the grid, centers Grammy, speaks and returns before advancing', async () => {
  const { environment, events } = finishEnvironment();
  await sequencingFunction('finishComparisonSequence', environment)(1);
  assert.deepEqual(events.filter(event => event.startsWith('play:')), Array.from({ length: 14 }, (_, i) => `play:${i + 1}`));
  assert.equal(events.filter(event => event === 'exit').length, 1);
  const stages = ['play:14', 'exit', 'hide-grid', 'avatar:center', 'speech:Bravo!', 'avatar:return', 'advance'];
  assert.ok(stages.every((event, index) => events.indexOf(event) > (index ? events.indexOf(stages[index - 1]) : -1)));
  assert.equal((environment.settledComparisonNotes as unknown[]).length, 0);
});

test('seeking to Bravo restores the empty canvas and centered avatar without replay or entrance', async () => {
  const { environment, events } = finishEnvironment();
  await sequencingFunction('finishComparisonSequence', environment)(1, 'bravo');
  assert.deepEqual(events, ['hide-grid', 'avatar:center:restore', 'action:bravo', 'speech:Bravo!', 'action:return-avatar', 'avatar:return', 'advance']);
  assert.equal(comparisonFinishCheckpoint('missing'), null);
});

test('cancelling while the exit mounts cannot schedule an old wait, celebrate or advance', async () => {
  const { environment, events, motion, cancel } = finishEnvironment();
  environment.tick = async () => { if (motion.comparisonExiting) cancel(); };
  await sequencingFunction('finishComparisonSequence', environment)(1);
  assert.ok(events.includes('play:14'));
  for (const forbidden of ['exit', 'hide-grid', 'speech:Bravo!', 'advance']) assert.ok(!events.includes(forbidden));
});

test('cancelling the exit wait prevents the old celebration and next section', async () => {
  const { environment, events, motion, cancel } = finishEnvironment();
  environment.waitMs = async () => { if (motion.comparisonExiting) { events.push('exit'); cancel(); } };
  await sequencingFunction('finishComparisonSequence', environment)(1);
  assert.ok(events.includes('exit'));
  assert.ok(!events.includes('speech:Bravo!'));
  assert.ok(!events.includes('advance'));
});

test('high notes retain the low melody pitches through the shared exit', async () => {
  const played: string[][] = [];
  let exited = 0;
  const environment: Record<string, unknown> = {
    section: { code: '1.1.2' }, lowIntroToneNotes, highIntroToneNotes, highIntroMelody, lowIntroMelody, lowIntroColumns,
    motion: { introEntering: [], placedNotes: [] },
    introExampleNotes: [], activeIntroExampleId: null,
    pitchRows: [{ hex: '#abc' }], resetY: 50,
    getRowIndexForTone: () => 0, rowCenter: () => 50,
    beginSequence: () => 1, isCurrentSequence: () => true,
    mark: () => {}, waitMs: async () => {}, tick: async () => {}, say: async () => {},
    lessonScreenSlideMs: 650,
    playIntroMelody: async () => {
      played.push(Array.from(environment.introExampleNotes as { toneNote: string }[], note => note.toneNote));
    },
    slideIntroNotesOut: async () => { exited = (environment.introExampleNotes as unknown[]).length; },
    startTask: async () => {},
  };
  await sequencingFunction('startIntroSequence', environment, ['setIntroScore', 'clearIntroExampleNotes'])('low-notes');
  const melodyNotes = lowIntroMelody.flatMap(event => event.tone ?? []);
  const highNotes = highIntroMelody.flatMap(event => event.tone ?? []);
  assert.deepEqual(played, [melodyNotes, [...melodyNotes, ...highNotes]]);
  assert.equal(exited, melodyNotes.length + highNotes.length);
  const score = (environment.introExampleNotes as { left: string; columns: number }[]).slice(0, melodyNotes.length);
  assert.deepEqual(Array.from(score, note => parseFloat(note.left) * 32 / 100 - note.columns / 2),
    [0, 2, 4, 8, 9, 10, 11, 12, 14, 16, 18, 19, 20, 22, 23, 24, 26, 28]);
});

test('the two learner placements remain together until their shared exit', async () => {
  const placed: { id: string; rowIndex: number; leftPercent: number; color: string }[] = [];
  const exits: string[][] = [];
  const transitions: number[] = [];
  const motion = { placedNotes: placed, placementVisible: true };
  const environment: Record<string, unknown> = {
    currentTask: { id: 'low-place', target: 'lower', reinforcement: 'Good.' },
    tasks: Array(2), taskIndex: 0, noteY: 75, motion,
    pitchRows: [{ hex: '#abc' }, { hex: '#def' }],
    getRowIndexForPercent: (y: number) => y > 50 ? 0 : 1,
    beginSequence: () => 1, isCurrentSequence: () => true,
    questionNarration: { submit: () => {} }, mark: () => {},
    clearIntroExampleNotes: () => {}, say: async () => {}, waitMs: async () => {},
    slidePlacedNotesOut: async () => { exits.push(Array.from(motion.placedNotes, note => note.id)); },
    startTask: async (index: number) => { transitions.push(index); },
  };
  const answer = sequencingFunction('handleSuccessfulDrop', environment);
  await answer();
  assert.deepEqual(Array.from(motion.placedNotes, note => note.id), ['low-place']);
  assert.equal(exits.length, 0);
  environment.taskIndex = 1;
  environment.currentTask = { id: 'high-place', target: 'upper', reinforcement: 'Good.' };
  environment.noteY = 25;
  await answer();
  assert.deepEqual(exits, [['low-place', 'high-place']]);
  assert.deepEqual(transitions, [1, 2]);
});

test('both 1.1.1 dragging segments enter from the left, exit after playback, and restore valid placements when seeking', () => {
  for (const id of ['drag-to-line', 'drag-to-space']) {
    const cue = linesSpacesCues.find(item => item.id === id)!;
    assert.equal(getLinesSpacesCheckpoint(id)?.slideDragIn, true);
    assert.equal(getLinesSpacesCheckpoint(id, 'placement')?.slideDragIn, true);
    assert.equal(getLinesSpacesCheckpoint(id, 'tone-0')?.slideDragIn, false);
    const exitIndex = cue.actions.findIndex(action => action.kind === 'drag-exit');
    assert.equal(cue.actions[exitIndex - 1].id, 'settle');
    assert.equal(cue.actions[exitIndex].durationMs, 650);
    assert.equal(getLinesSpacesCheckpoint(id, 'slide-out')?.settledDrag, true);
    assert.equal(getLinesSpacesCheckpoint(id, 'slide-out')?.clearCanvas, false);
    assert.equal(getLinesSpacesCheckpoint(id, 'slide-out')?.slideDragIn, false);
  }
  assert.equal(linesSpacesCues.find(item => item.id === 'drag-to-line')!.timing.leadIn, 650);
});

function matchEnvironment(index: number, cancelExit = false) {
  const events: string[] = [];
  const questions = ['B4', 'C5'].map((sourceNote, i) => ({
    id: `match-${i + 1}`, gridNotes: [sourceNote, 'A4'], sourceNote, prompt: `Question ${i + 1}`,
  }));
  let token = 0;
  const environment: Record<string, unknown> = {
    isPlaying: true, answerLocked: false, sourceLanded: false,
    phase: index < 0 ? 'first-choice' : 'question', questionIndex: index,
    firstChoiceNotes: ['F4', 'A4'], introductorySourceNote: 'F4', questions,
    get currentQuestion() { return questions[Number(environment.questionIndex)]; },
    beginSequence: () => ++token, isCurrentSequence: (current: number) => current === token,
    getCorrectIndex: () => 0,
    mark: (cue: string, action: string) => events.push(`${cue}/${action}`),
    moveSourceBesideMatch: async () => { environment.sourceLanded = true; },
    playMatchingPair: async () => { events.push('play-pair'); },
    say: async (line: string) => { events.push(line); },
    questionNarration: { submit() {}, start: (speak: () => Promise<void>) => speak() },
    playSourcePreview: async () => { events.push('preview'); },
    runQuestionCycle() {}, tick: async () => {},
    lessonScreenSlideMs: 650, shouldReduceMotion: () => false,
    waitMs: async (ms: number) => {
      if (ms !== 650) return;
      assert.equal(environment.answerLocked, true);
      events.push(String(environment.noteSlide));
      if (environment.noteSlide === 'exit-right') {
        assert.equal(environment.sourceLanded, true);
        assert.equal(environment.questionIndex, index);
        if (cancelExit) token++;
      }
    },
    inspector: undefined, onComplete: () => { events.push('outro'); },
  };
  const answer = sequencingFunction('handleGridNoteClick', environment, ['waitForNoteSlide', 'startQuestion', 'finishLesson'], matchScript);
  return { answer, events, environment };
}

test('the demonstrated and later correct matches exit before the next set enters', async () => {
  for (const index of [-1, 0]) {
    const { answer, events, environment } = matchEnvironment(index);
    await answer(0);
    assert.deepEqual(events.slice(-6), ['play-pair', 'exit-right', `match-${index + 2}/prompt`, 'enter-left', `Question ${index + 2}`, 'preview']);
    assert.equal(environment.answerLocked, false);
  }
});

test('the final match exits before Bravo, and a canceled exit cannot start the outro', async () => {
  const final = matchEnvironment(1);
  await final.answer(0);
  assert.deepEqual(final.events.slice(-5), ['play-pair', 'exit-right', 'finish/bravo', 'Bravo!', 'outro']);
  const canceled = matchEnvironment(1, true);
  await canceled.answer(0);
  assert.equal(canceled.events.at(-1), 'exit-right');
});

function scoreEnvironment(outro = true) {
  const events: string[] = [];
  let now = 0;
  let origin = 0;
  let speechAt = 0;
  const starts: number[] = [];
  const context = { get currentTime() { return now / 1000; } };
  let mounted = false;
  let valid = true;
  const environment: Record<string, unknown> = {
    scoreNowMs: () => now, prepareScoreAudio: () => context, canAdvancePlayback: () => true,
    scoreCursorAnimation: undefined, scoreScrollAnimation: undefined,
    scorePlaybackRate: 1, introGreeting: 'Hello',
    avatarReady: false, section: { code: '1.1.4', label: 'Match the Pitch' }, isMusicalOutro: outro,
    skipScorePreludeRequested: false, resetY: 50,
    scoreTotalSlots: 4, scoreTotalColumns: 2, scorePlaybackSlotDurationMs: 100,
    scorePlaybackEventsBySlot: new Map(Array.from({ length: 4 }, (_, slot) => [slot, [{ frequency: slot, durationMs: 90 }]])),
    beginSequence: () => 1, isCurrentSequence: () => valid, mark() {},
    clearIntroExampleNotes() {}, stopTone() {}, lessonScreenSlideMs: 650, shouldReduceMotion: () => false,
    tick: async () => { mounted = true; if (environment.scoreNoteSlide !== 'exit-right') events.push('mounted'); },
    waitMs: async (ms: number) => {
      if (ms === 650) {
        assert.equal(environment.scorePreludeRunning, true);
        events.push(String(environment.scoreNoteSlide));
      }
      now += ms + 5;
    },
    startScoreCursorAnimation: () => { origin = now; events.push('playback-start'); },
    stopScoreCursorAnimation: () => events.push('playback-end'),
    startVoice: (_context: unknown, slot: number, _duration: number, _gain: number, _token: number,
      _wave: string, _ids: unknown, time: number) => {
      starts.push(Math.round(time * 1000 - origin));
      events.push(`note:${slot}`);
    },
    speakWithLessonAvatar: (text: string, options: { wave: boolean }) => {
      speechAt = now - origin;
      assert.equal(mounted, true, 'speech requires the mounted avatar');
      events.push(`speech:${text}:${options.wave}`);
      // Narration must not block the simultaneous score or await avatarReady.
      return new Promise<void>(() => {});
    },
    say: async (text: string) => { events.push(`speech:${text}`); },
  };
  return { environment, events, starts, speechTime: () => speechAt, cancel: () => { valid = false; } };
}

test('the closing score slides in, plays with the nonblocking goodbye, and slides out before completion', async () => {
  const { environment, events } = scoreEnvironment();
  assert.equal(environment.avatarReady, false);
  const result = await sequencingFunction('playScorePreludeSequence', environment, ['sayDuringScorePrelude'])();
  assert.equal(result, true);
  assert.deepEqual(events, ['mounted', 'enter-left', 'playback-start', 'speech:See you next time!:false',
    'note:0', 'note:1', 'note:2', 'note:3', 'playback-end', 'exit-right']);
  assert.equal(environment.scorePreludeRunning, false);
  assert.equal(environment.narrationText, 'See you next time!');
});

test('opening greeting retains its midpoint timing and wave', async () => {
  const { environment, events, starts, speechTime } = scoreEnvironment(false);
  await sequencingFunction('playScorePreludeSequence', environment, ['sayDuringScorePrelude'])();
  assert.ok(events.includes('speech:Hello:true'));
  assert.deepEqual(starts, [0, 100, 200, 300]);
  assert.ok(speechTime() >= 200 && speechTime() < 245);
  assert.ok(!events.includes('speech:See you next time!:false'));
});

test('canceling before playback or skipping the score prevents an old goodbye', async () => {
  for (const skip of [false, true]) {
    const { environment, events, cancel } = scoreEnvironment();
    if (skip) environment.skipScorePreludeRequested = true;
    else environment.tick = async () => { cancel(); };
    await sequencingFunction('playScorePreludeSequence', environment, ['sayDuringScorePrelude'])();
    assert.ok(!events.includes('playback-start'));
    assert.ok(!events.some(event => event.startsWith('speech:')));
  }
});

test('stale score narration neither speaks nor overwrites the current bubble', async () => {
  const { environment, events, cancel } = scoreEnvironment();
  environment.narrationText = 'Current question';
  cancel();
  await sequencingFunction('sayDuringScorePrelude', environment)('See you next time!', 1);
  assert.deepEqual(events, []);
  assert.equal(environment.narrationText, 'Current question');
});

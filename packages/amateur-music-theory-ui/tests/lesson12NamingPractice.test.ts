import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { fullRowData } from '@mlt/pitch-data';
import { calculateLessonGridLayout, snapLessonPlacement } from '@mlt/lesson-kit';
import { pianoLessonRange } from '../src/lesson12PianoRange';
import { lesson12LegendColumns } from '../src/lesson12Grid';
import { getLesson12SeekTarget, lesson12Cues } from '../src/lesson12Cues';

const practiceSections = ['naming-practice', 'flat-practice', 'sharp-practice'];

const source = await readFile(new URL('../src/PitchLesson12Section.svelte', import.meta.url), 'utf8');
const script = ts.createSourceFile('scene.ts', source.split('<script lang="ts">')[1].split('</script>')[0], ts.ScriptTarget.Latest, true);
function initializer(name: string): ts.Expression {
  const expression = script.statements.filter(ts.isVariableStatement)
    .flatMap(statement => [...statement.declarationList.declarations])
    .find(declaration => declaration.name.getText(script) === name)?.initializer;
  assert.ok(expression, `Missing ${name}`); return expression;
}
function derived(name: string): string {
  const expression = initializer(name);
  assert.ok(ts.isCallExpression(expression)); return expression.arguments[0].getText(script);
}
function declaration(name: string): string {
  const node = script.statements.find(item => ts.isFunctionDeclaration(item) && item.name?.text === name);
  assert.ok(node, `Missing ${name}`); return node.getText(script);
}
function evaluate(code: string, environment: Record<string, unknown>) {
  return runInNewContext(ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, environment);
}

test('The three practice subsections keep exactly the 1.3.1 grid dimensions and range at wide, narrow, and height-limited sizes', () => {
  const code = `${declaration('selectPitchRows')}
    const rowsByGridKind = ${initializer('rowsByGridKind').getText(script)};
    const rows = rowsByGridKind[section.id === 'accidentals' ? 'chromatic-c' : 'practice'];
    const displayRowCount = rows.length;
    const layoutRowCount = displayRowCount;
    const compactGrid = ${derived('compactGrid')};
    const layoutGridColumnCount = ${derived('layoutGridColumnCount')};
    const layout = ${derived('gridLayout')};
    ({ layout, rows });`;
  for (const [frameWidth, frameHeight, pianoSpaceHeight] of [[340, 500, 92], [900, 700, 140], [1440, 240, 140]]) {
    const environment = {
      frameWidth, frameHeight, pianoSpaceHeight, compactGridWidth: Math.min(frameWidth, 576),
      pianoLessonRange, pitchRows: fullRowData, pianoMorphLayout: null, calculateLessonGridLayout,
      gridColumnCount: 28, legendWidthUnits: lesson12LegendColumns, fallbackCellSize: 18,
    };
    const previous = evaluate(code, { ...environment, section: { id: 'accidentals' } });
    for (const sectionId of practiceSections) {
      const practice = evaluate(code, { ...environment, section: { id: sectionId } });
      assert.deepEqual({ ...practice.layout }, { ...previous.layout });
      assert.deepEqual(Array.from(practice.rows, (row: any) => row.midi),
        Array.from(previous.rows, (row: any) => row.midi));
      assert.equal(practice.rows[0].toneNote, 'C5');
      assert.equal(practice.rows.at(-1).toneNote, 'C4');
      assert.equal(practice.rows.length, 13);
    }
  }
});

test('Naming Practice previews the same pitch in different columns and preserves the question’s spelling', () => {
  const displayRows = fullRowData.filter(row => row.midi! >= 60 && row.midi! <= 72);
  const environment = {
    section: { id: 'naming-practice' }, interaction: 'placement', answerLocked: false, isPlaying: true,
    placementPointerId: null, placementPreviewTone: null, placementLeftPercent: 0,
    placementLayer: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 160, height: 140 }) },
    displayRows, displayRowCount: displayRows.length, layoutGridColumnCount: 16, snapLessonPlacement,
    placementTargetTone: 'Db4', placementRevealLabel: 'C♯',
    sourceRowByTone: new Map(displayRows.map(row => [row.toneNote, row])),
    accidentalMode: { sharp: true, flat: false },
  };
  const preview = evaluate(`const freeColumnPlacement = ${derived('freeColumnPlacement')};
    ${declaration('updatePlacementPointer')}
    ${declaration('placementLabel')}
    (x: number) => {
      updatePlacementPointer({ clientX: x, clientY: 40 } as PointerEvent);
      return [placementPreviewTone, placementLeftPercent, placementLabel('Gb4')];
    };`, environment);
  assert.deepEqual(Array.from(preview(20)), ['A4', 12.5, 'F♯']);
  assert.deepEqual(Array.from(preview(120)), ['A4', 75, 'F♯']);
});

test('every naming question is in C4–C5 with unnumbered written, spoken, and revealed labels and seekable retries', async () => {
  const names = ['combinedPracticeQuestions', 'flatPracticeQuestions', 'sharpPracticeQuestions'];
  const questions: Array<{ toneNote: string; prompt: string; spokenPrompt: string; revealLabel: string }> = [];
  const environment = {
    gridKind: '', letterLegendOnly: true, accidentalMode: {},
    mark() {}, say: async () => {}, isCurrentSequence: () => true,
    askPlacement: async (question: typeof questions[number]) => { questions.push(question); },
    finishSection: async () => {}, inspector: { status() {} },
  };
  for (const sectionId of practiceSections) {
    questions.length = 0;
    await evaluate(`${names.map(name => `const ${name} = ${initializer(name).getText(script)};`).join('\n')}
      ${declaration('runPractice')}
      runPractice(1);`, { ...environment, section: { id: sectionId }, interaction: 'placement', answerLocked: false, onComplete() {} });
    assert.equal(questions.length, 3);
    for (const question of questions) {
      const row = fullRowData.find(row => row.toneNote === question.toneNote)!;
      assert.ok(row.midi! >= 60 && row.midi! <= 72);
      assert.doesNotMatch([question.prompt, question.spokenPrompt, question.revealLabel].join(' '), /\d/);
    }
    for (const cue of lesson12Cues[sectionId]) {
      for (const action of cue.actions ?? []) {
        assert.doesNotMatch(action.title, /[A-G][♭♯]?\d/);
        assert.ok(getLesson12SeekTarget(lesson12Cues[sectionId], cue.id, action.id));
      }
    }
  }
});

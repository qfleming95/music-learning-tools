import { repeatedQuestionPrompt } from './repeatedQuestionPrompt';
/** Shared curriculum range for sections 1.1.1–1.1.3; keep global pitch rows intact. */
export const lesson11PitchRange = { high: 'A5', low: 'A3' } as const;
export const lowIntroToneNotes = ['Eb2', 'F2', 'G2', 'Ab2', 'Bb2', 'C3'];
const lowIntroRhythm: ReadonlyArray<readonly [string | null, number]> = [
  ['Eb2', 1], ['Bb2', 0.5], [null, 0.5], ['Bb2', 2],
  ['C3', 0.5], ['Bb2', 0.5], ['Ab2', 0.5], ['C3', 0.5], ['Bb2', 1], ['Eb2', 1],
  ['F2', 1], ['G2', 0.5], ['Ab2', 0.5], ['G2', 1], ['F2', 0.5], ['Eb2', 0.5],
  ['F2', 1], ['C3', 0.5], [null, 0.5], ['Bb2', 2],
];
function layoutLowIntroMelody() {
  let nextColumn = 0;
  return lowIntroRhythm.map(([tone, beats]) => {
    const startColumn = nextColumn;
    const columns = beats * 2;
    nextColumn += columns;
    return { tone, beats, startColumn, columns, id: `low-intro-${startColumn}` };
  });
}

export const lowIntroMelody = layoutLowIntroMelody();
export const lowIntroColumns = lowIntroMelody.reduce((sum, event) => sum + event.columns, 0);
const highPitch = (tone: string) => tone.slice(0, -1) + (Number(tone.slice(-1)) + 3);
export const highIntroToneNotes = lowIntroToneNotes.map(highPitch);
export const highIntroMelody = lowIntroMelody.map(event => ({
  ...event,
  tone: event.tone === null ? null : highPitch(event.tone),
  id: `high-intro-${event.startColumn}`,
}));

export const pitchMatchExample = { gridNotes: ['A2', 'D3', 'F4', 'A5'], sourceNote: 'F4' } as const;

type ComparisonMode = 'higher' | 'lower';

export type ComparisonPair = {
    id: string;
    mode: ComparisonMode;
    toneNotes: readonly [string, string];
    question: string;
    underlinedWord: 'higher' | 'lower';
  };

export const comparisonPairs: readonly ComparisonPair[] = ([
    {
      id: 'comparison-1',
      mode: 'higher',
      toneNotes: ['G5', 'E4'],
    },
    {
      id: 'comparison-2',
      mode: 'lower',
      toneNotes: ['E5', 'A5'],
    },
    {
      id: 'comparison-3',
      mode: 'higher',
      toneNotes: ['B3', 'E5'],
    },
    {
      id: 'comparison-4',
      mode: 'lower',
      toneNotes: ['A4', 'A3'],
    },
    {
      id: 'comparison-5',
      mode: 'higher',
      toneNotes: ['F5', 'C4'],
    },
    {
      id: 'comparison-6',
      mode: 'lower',
      toneNotes: ['F4', 'D5'],
    },
    {
      id: 'comparison-7',
      mode: 'higher',
      toneNotes: ['D4', 'A5'],
    },
  ] as const).map((pair, index) => ({
    ...pair,
    question: repeatedQuestionPrompt(index, `Which note has the ${pair.mode} pitch?`, `Which is ${pair.mode}?`),
    underlinedWord: pair.mode,
  }));


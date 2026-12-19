import { lessonDefinitions } from './lessons';

type LessonCard = {
  code: string;
  title: string;
  available: boolean;
};

function topic(id: string, title: string, notes: number[][], upcoming: LessonCard[] = []) {
  const lessons = lessonDefinitions
    .filter(lesson => lesson.trail[0] === title)
    .map(lesson => ({ code: lesson.code, title: lesson.title, available: true }));
  const children = [...lessons, ...upcoming]
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  return { id, title, notes, children };
}

export const foundations = [
  topic('pitch-introduction', 'Pitch Grid Introduction', [[7, 20], [17, 12], [27, 4]]),
  topic('intervals-i', 'Intervals I', [[8, 20], [8, 16], [24, 20], [24, 12]]),
  topic('diatonic-scale', 'The Diatonic Scale', [[4, 20], [12, 16], [20, 12], [28, 8]]),
];

export const branches = [
  topic('melody', 'Digital Patterns', [[4, 16], [12, 8], [20, 12], [28, 4]]),
  topic('harmony', 'Intervals II', [[10, 20], [10, 12], [10, 4], [23, 24], [23, 16], [23, 8]]),
];

export const chordDegrees = topic('chord-degrees', 'Chord Degrees', [
  [6, 24], [6, 16], [6, 8], [16, 20], [16, 12], [16, 4], [26, 24], [26, 12], [26, 4],
]);

export const tonicDigitalPatterns = topic('tonic-digital-patterns', 'Tonic Digital Patterns', [
  [4, 20], [12, 16], [20, 12], [28, 20],
]);

export const improvisationBranches = [
  topic('dominant-digital-patterns', 'Dominant Digital Patterns', [[4, 12], [12, 8], [20, 4], [28, 12]]),
  topic('subdominant-digital-patterns', 'Sub-Dominant Digital Patterns', [[4, 16], [12, 12], [20, 8], [28, 16]]),
];

export const diatonicModes = topic('diatonic-modes', 'Diatonic Modes', [
  [4, 20], [8, 20], [12, 16], [16, 16], [20, 12], [24, 8], [28, 4],
]);

export const intervalBranches = [
  topic('chords-i', 'Simple 3-Note Chords', [[10, 20], [10, 12], [10, 4], [23, 24], [23, 16], [23, 8]], [
    { code: '3.2', title: '3-Note Chords: Major & Minor', available: false },
  ]),
  topic('intervals-iii', 'Intervals III', [[8, 20], [8, 12], [24, 24], [24, 4]]),
  topic('counterpoint', 'Counterpoint Introduction', [[5, 20], [13, 16], [21, 20], [13, 4], [21, 8], [29, 4]]),
];

export const counterpointSequence = [
  topic('first-species', 'First Species', [[5, 20], [5, 8], [16, 16], [16, 4], [27, 20], [27, 12]]),
  topic('second-species', 'Second Species', [[4, 20], [4, 8], [12, 4], [20, 16], [20, 8], [28, 12]]),
];

export const diatonicChords = topic('diatonic-chords', 'Diatonic 3-Note Chords', [
  [6, 20], [6, 12], [6, 4], [16, 24], [16, 16], [16, 8], [26, 20], [26, 12], [26, 4],
]);

export const advancedThreeNoteChords = topic('advanced-three-note-chords', 'Advanced 3-Note Chords', [
  [6, 24], [6, 16], [6, 4], [16, 20], [16, 16], [16, 8], [26, 24], [26, 12], [26, 4],
]);

export const fourNoteChords = topic('four-note-chords', '4-Note Chords', [
  [9, 24], [9, 18], [9, 12], [9, 6], [23, 22], [23, 16], [23, 10], [23, 4],
]);

export const chordInversions = topic('chord-inversions-i', 'Chord Inversions I', [
  [6, 24], [6, 16], [6, 12], [16, 20], [16, 16], [16, 8], [26, 20], [26, 12], [26, 4],
]);

export const chordProgressions = topic('chord-progressions-i', 'Diatonic Chord Progressions I', [
  [6, 24], [6, 16], [6, 8], [16, 20], [16, 12], [16, 4], [26, 24], [26, 16], [26, 8],
]);

export const chordProgressionsWithInversions = topic('chord-progressions-with-inversions', 'Diatonic Chord Progressions II', [
  [6, 24], [6, 16], [6, 8], [16, 20], [16, 16], [16, 8], [26, 16], [26, 8], [26, 4],
]);

export const diatonicFourNoteChords = topic('diatonic-four-note-chords', 'Diatonic 4-Note Chords', [
  [5, 24], [5, 18], [5, 12], [5, 6], [16, 22], [16, 16], [16, 10], [16, 4],
  [27, 24], [27, 18], [27, 12], [27, 6],
]);

export const chordProgressionsThree = topic('chord-progressions-iii', 'Diatonic Chord Progressions III', [
  [5, 24], [5, 18], [5, 12], [5, 6], [16, 20], [16, 16], [16, 10], [16, 4],
  [27, 24], [27, 16], [27, 12], [27, 8],
]);

export const topLevelOutline = [
  ...foundations, ...branches, chordDegrees, tonicDigitalPatterns, ...improvisationBranches, diatonicModes,
  ...intervalBranches, ...counterpointSequence, diatonicChords, advancedThreeNoteChords, fourNoteChords,
  chordInversions, chordProgressions,
  diatonicFourNoteChords, chordProgressionsWithInversions, chordProgressionsThree,
];
export type Topic = (typeof topLevelOutline)[number];

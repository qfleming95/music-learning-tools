import { tonalLessons } from './tonalLessons';
import type { LessonAvatarCharacter } from './lessonAvatar';
import { harmonyLessonSeeds } from './harmonyIntervals';

export type LessonSection = {
  id: string;
  code: string;
  label: string;
  description: string;
};

type LessonSectionSeed = Omit<LessonSection, 'code'>;

export type LessonDefinition = {
  code: string;
  title: string;
  body: string;
  trail: string[];
  sections: LessonSection[];
  canvasLayout: 'default' | 'shell-only';
  avatarCharacter: LessonAvatarCharacter | null;
};

const lessonSectionOverrides: Record<string, LessonSectionSeed[]> = {
  ...Object.fromEntries([...tonalLessons, ...harmonyLessonSeeds].map(lesson => [lesson.code, lesson.sections])),
  '1.1': [
    {
      id: 'lines-spaces',
      label: 'Lines and Spaces',
      description: 'Recognize whether a pitch sits on a horizontal line or inside a pitch space.',
    },
    {
      id: 'high-low',
      label: 'High and Low in Pitch Space',
      description: 'Use a vertical pitch field to sort low sounds lower and high sounds higher.',
    },
    {
      id: 'differentiate-pitches',
      label: 'Differentiate Two Pitches',
      description: 'Compare two sounding notes and identify which pitch is higher or lower.',
    },
    {
      id: 'matching-pitches',
      label: 'Match the Pitch',
      description: 'Listen for exact pitch matches and select the matching note on the pitch grid.',
    },
  ],
  '1.2': [
    {
      id: 'letter-names',
      label: 'Letter Names',
      description: 'Reveal the natural pitch letters from A through G and place three named notes on the grid.',
    },
    {
      id: 'letter-cycle',
      label: 'Repeating Letter Names',
      description: 'Continue upward through the A-through-G cycle and recognize the letter above a displayed note.',
    },
    {
      id: 'name-octaves',
      label: 'Add Octave Numbers',
      description: 'Distinguish pitches with the same letter name by giving each one its octave number.',
    },
    {
      id: 'octaves',
      label: 'Hear an Octave',
      description: 'Compare matching letter names and hear the distance from one A to the next.',
    },
    {
      id: 'octave-numbers',
      label: 'Octave Numbers',
      description: 'Expand the pitch range and use octave numbers to identify exact pitches across C boundaries.',
    },
  ],
  '1.3': [
    {
      id: 'accidentals',
      label: 'Sharps and Flats',
      description: 'Reveal the chromatic pitches and name them with flats, sharps, and enharmonic spellings.',
    },
    {
      id: 'flat-practice',
      label: 'Practice Flat Names',
      description: 'Place pitches named with flats.',
    },
    {
      id: 'sharp-practice',
      label: 'Practice Sharp Names',
      description: 'Place pitches named with sharps.',
    },
    {
      id: 'naming-practice',
      label: 'Practice Two Names',
      description: 'Place pitches named with both their flat and sharp spellings.',
    },
  ],
  '1.4': [
    { id: 'interval-introduction', label: 'What Is an Interval?', description: 'Compare pitches at the same time and at different times.' },
    { id: 'unison', label: 'Unison', description: 'Hear two pitches with no distance between them.' },
    { id: 'minor-seconds', label: 'Minor 2nds', description: 'Move one pitch above or below to create a minor 2nd.' },
    { id: 'minor-seconds-above', label: 'Minor 2nds Above', description: 'Place notes one pitch above each reference.' },
    { id: 'minor-seconds-below', label: 'Minor 2nds Below', description: 'Place notes one pitch below each reference.' },
  ],
  '1.5': [
    { id: 'major-seconds', label: 'Major 2nds', description: 'Move two pitches above or below to create a major 2nd.' },
    { id: 'major-seconds-above', label: 'Major 2nds Above', description: 'Place notes two pitches above each reference.' },
    { id: 'major-seconds-below', label: 'Major 2nds Below', description: 'Place notes two pitches below each reference.' },
  ],
  '1.6': [
    { id: 'interval-practice', label: 'Create an Interval', description: 'Create unison, minor 2nd, and major 2nd intervals in any column.' },
  ],
  '2.1': [
    { id: 'scale-introduction', label: 'What Is a Scale?', description: 'Hear groups of notes and meet the diatonic scale.' },
    { id: 'seven-notes', label: 'Seven Notes, Repeating', description: 'Hear seven notes and their repetition in another octave.' },
    { id: 'scale-intervals', label: 'Two Interval Sizes', description: 'Compare major and minor 2nds between neighbouring notes.' },
    { id: 'find-major-seconds', label: 'Find the Major 2nds', description: 'Find and mark all five major-2nd pairs from C4 to C5.' },
    { id: 'find-minor-seconds', label: 'Find the Minor 2nds', description: 'Find the two minor-2nd pairs while keeping earlier pairs marked.' },
    { id: 'scale-pattern', label: 'The Interval Pattern', description: 'Follow +2, +2, +1, +2, +2, +2, +1 as the scale plays.' },
    { id: 'build-scale', label: 'Build from C', description: 'Place each next note in the highlighted column to build a diatonic scale.' },
    { id: 'build-scale-f', label: 'Build from F', description: 'Use the same interval pattern to build a diatonic scale starting on F.' },
  ],
};

const lessonSeeds: Array<Pick<LessonDefinition, 'code' | 'title' | 'body'> & { trail?: string[] }> = [
  {
    code: '1.1',
    title: 'The Pitch Grid',
    body: 'Introduces lines and spaces, high and low pitch placement, pitch comparison, and exact pitch matching.',
  },
  {
    code: '1.2',
    title: 'Naming Simple Pitches',
    body: 'Introduces the repeating A-through-G pitch names, octaves, and octave numbers.',
  },
  {
    code: '1.3',
    title: 'Naming Chromatic Pitches',
    body: 'Introduces sharps, flats, and the two names for each black key, then puts those names into practice.',
  },
  {
    code: '1.4',
    trail: ['Intervals I'],
    title: 'Intervals: Minor 2nds',
    body: 'Introduces intervals, unison, and minor 2nds through listening and note placement.',
  },
  {
    code: '1.5',
    trail: ['Intervals I'],
    title: 'Intervals: Major 2nds',
    body: 'Build major 2nds above and below a reference pitch.',
  },
  {
    code: '1.6',
    trail: ['Intervals I'],
    title: 'Practice: Unisons, Minor 2nds, Major 2nds',
    body: 'Practice unisons and seconds in three phases, from placing pitches above and below to choosing their position in time.',
  },
  {
    code: '2.1',
    title: 'Building the Diatonic Scale',
    trail: ['The Diatonic Scale'],
    body: 'Find the major and minor 2nds in a diatonic scale, then build scales from C and F.',
  },
  ...tonalLessons.map(({ code, title, body }) => ({
    code, title, body, trail: [code === '2.4' ? 'Digital Patterns' : 'The Diatonic Scale'],
  })),
  ...harmonyLessonSeeds,
];

export const lessonDefinitions: LessonDefinition[] = lessonSeeds.map((lesson) => ({
  ...lesson,
  trail: lesson.trail ?? ['Pitch Grid Introduction'],
  sections: lessonSectionOverrides[lesson.code].map((section, index) => ({
    ...section,
    code: `${lesson.code}.${index + 1}`,
  })),
  canvasLayout: 'shell-only',
  avatarCharacter: 'grammy',
}));

export function getLessonDefinition(code: string): LessonDefinition | undefined {
  return lessonDefinitions.find((lesson) => lesson.code === code);
}

export const pitchGridMusicalIntro: LessonSection = {
  id: 'musical-introduction',
  code: '1.1.0',
  label: 'Musical Introduction',
  description: 'Listen to the opening score on the pitch grid.',
};

export const namingPitchesMusicalIntro: LessonSection = {
  ...pitchGridMusicalIntro,
  code: '1.2.0',
};

export function getLessonMusicalIntro(lessonCode: string): LessonSection | undefined {
  if (lessonCode === '1.1') return pitchGridMusicalIntro;
  if (lessonCode === '1.2') return namingPitchesMusicalIntro;
}

export function getLessonEntryStep(lesson: LessonDefinition, sectionId?: string): number {
  const sectionIndex = lesson.sections.findIndex(section => section.id === sectionId);
  return sectionIndex >= 0 ? sectionIndex + 1 : getLessonMusicalIntro(lesson.code) ? 0 : 1;
}

import { createScaleNotes } from './lesson14Scale';

// Digits index the eight visible scale positions. Position 8 repeats degree 1.
export type Round = {
  melody: string;
  prompt: string;
  answers: string;
  home?: '1' | '6';
  scale?: 'C' | 'F';
  choices?: string;
};
type Activity = {
  id: string;
  label: string;
  description: string;
  mode: 'home' | 'degree' | 'place' | 'translate' | 'rest' | 'resolve' | 'center';
  rounds: Round[];
};

function homeTune(melody: string, home: '1' | '6' = '1', choices = '1234567'): Round {
  return { melody, home, answers: home, choices, prompt: 'Which note sounds like home?' };
}

export const tonalLessons: { code: string; title: string; body: string; sections: Activity[] }[] = [
  {
    code: '2.2', title: 'Tonal Centers', body: 'Help a note find home and compare two tonal centers using the same seven pitches.',
    sections: [
      { id: 'hear-home', label: 'Coming Home', description: 'Compare a tune with and without its final note.', mode: 'home', rounds: [
        homeTune('135432'),
      ] },
      { id: 'tonal-center', label: 'The Tonal Center', description: 'Play a few pitches and come home to C.', mode: 'home', rounds: [
        homeTune('35421'),
      ] },
      { id: 'finding-home', label: 'Finding Home', description: 'Move the last note until the tune comes home.', mode: 'home', rounds: [
        homeTune('531432', '1', '13'),
        homeTune('31542', '1', '125'),
        homeTune('153452', '1', '12345'),
        homeTune('351432'),
      ] },
      { id: 'moving-home', label: 'Moving Home', description: 'Keep the same seven pitches. Listen for a change in the low note between the two tunes.', mode: 'home', rounds: [
        homeTune('1354321'),
        homeTune('631356', '6'),
      ] },
      { id: 'find-home', label: 'Find Home', description: 'Listen for the tonal center in twelve tunes.', mode: 'home', rounds: [
        homeTune('135321', '1', '16'),
        homeTune('63876', '6', '16'),
        homeTune('68356', '6', '16'),
        homeTune('35121', '1', '136'),
        homeTune('153421', '1', '156'),
        homeTune('386576', '6', '356'),
        homeTune('3514321'),
        homeTune('683756', '6'),
        homeTune('38656', '6'),
        homeTune('351432'),
        homeTune('38675', '6'),
        homeTune('53125'),
      ] },
    ],
  },
  {
    code: '2.3', title: 'Scale Degrees', body: 'Use numbers to carry a melody from C to F and circle the degree that sounds like home.',
    sections: [
      { id: 'same-melody', label: 'The Same Melody?', description: 'Listen in C and then in F. Each pitch has moved up, but the steps of the tune stay the same.', mode: 'degree', rounds: [
        { melody: '12321', scale: 'F', answers: '1', prompt: 'Count from F as 1. What number ends the second tune?' },
      ] },
      { id: 'number-scale', label: 'Numbering the Scale', description: 'A scale degree gives a note’s position in the scale. Count C, D, E as 1, 2, 3 and keep going.', mode: 'degree', rounds: [
        { melody: '12345', answers: '5', prompt: 'Which degree is G?' },
      ] },
      { id: 'repeat-degrees', label: 'Seven Degrees, Repeating', description: 'After 7 the names and numbers repeat an octave higher.', mode: 'degree', rounds: [
        { melody: '5678', answers: '1', prompt: 'What degree is the higher C?' },
      ] },
      { id: 'letters-numbers', label: 'Letters to Numbers', description: 'Find the position of the last note in each scale.', mode: 'degree', rounds: [
        { melody: '153', answers: '3', prompt: 'In the C scale, what degree is E?' },
        { melody: '1354', scale: 'F', answers: '4', prompt: 'In the F scale, what degree is B♭?' },
      ] },
      { id: 'numbers-pitches', label: 'Numbers to Pitches', description: 'Count up the scale to place a missing pitch.', mode: 'place', rounds: [
        { melody: '123', answers: '4', prompt: 'Add degree 4 in C.' },
        { melody: '123', scale: 'F', answers: '4', prompt: 'Now add degree 4 in F.' },
      ] },
      { id: 'translate-melody', label: 'Musical Translation', description: 'Moving a tune to a new pitch level is called transposition. Keep the same degree pattern.', mode: 'translate', rounds: [
        { melody: '135321', scale: 'F', answers: '35321', prompt: 'Listen in C. Starting on F, place each remaining pitch in order.' },
      ] },
      { id: 'circle-home', label: 'Which Degree Is Home?', description: 'The number tells us the scale position. A circle marks home. Keep C as degree 1 in both tunes.', mode: 'center', rounds: [
        { melody: '5314321', answers: '1', prompt: 'Which degree would you circle?' },
        { melody: '3863756', home: '6', answers: '6', prompt: 'The low note changed. Which degree is home now?' },
      ] },
    ],
  },
  {
    code: '2.4', title: 'Stable and Unstable Scale Degrees', body: 'Hear tension and rest in major and choose how a melody resolves.',
    sections: [
      { id: 'rest-continue', label: 'Rest or Continue?', description: 'Listen with C as home. Try both feelings. This first experiment has no wrong answer.', mode: 'rest', rounds: [
        { melody: '13542', answers: '12', prompt: 'Would you rest here or keep singing?' },
        { melody: '135421', answers: '12', prompt: 'How does the extra note change your answer?' },
      ] },
      { id: 'stable-degrees', label: 'Stable Pitches', description: 'In these major tunes 1, 3 and 5 sound relatively settled. Home gives the strongest sense of rest.', mode: 'rest', rounds: [
        { melody: '1253', answers: '1', prompt: 'Does the last degree belong to the resting group?' },
        { melody: '1345', answers: '1', prompt: 'What about degree 5?' },
      ] },
      { id: 'unstable-degrees', label: 'Unstable Pitches', description: 'In this setting 2, 4, 6 and 7 often make us expect another note.', mode: 'rest', rounds: [
        { melody: '13567', answers: '2', prompt: 'Rest or continue on this last degree?' },
        { melody: '13543', answers: '1', prompt: 'Which group does the last degree belong to now?' },
      ] },
      { id: 'resolution', label: 'Resolution', description: 'Moving from tension to rest is called resolution. Try the two minor 2nds you found in Lesson 2.1.', mode: 'resolve', rounds: [
        { melody: '13567', answers: '8', prompt: 'Move up a minor 2nd from 7 to the higher 1.' },
        { melody: '1354', answers: '3', prompt: 'Move down a minor 2nd from 4.' },
      ] },
      { id: 'where-next', label: 'Where Can I Go?', description: 'Move one scale step to a stable pitch. Sometimes either direction works.', mode: 'resolve', rounds: [
        { melody: '1356', answers: '5', prompt: 'Resolve 6 to a stable neighbour.' },
        { melody: '1532', answers: '13', prompt: 'Try both neighbours of 2. Choose your favourite.' },
      ] },
      { id: 'finish-melody', label: 'Finish the Melody', description: 'Choose an ending for each musical effect. Listen to your complete tune before moving on.', mode: 'resolve', rounds: [
        { melody: '135654', answers: '35', prompt: 'End on either stable neighbour of 4.' },
        { melody: '13543', answers: '24', prompt: 'Leave the tune hanging. Step to an unstable neighbour.' },
        { melody: '535432', answers: '1', prompt: 'Bring the tune home by one step.' },
      ] },
    ],
  },
];

export const activities = new Map(tonalLessons.flatMap(lesson => lesson.sections.map(item => [item.id, item] as const)));
export const scales = { C: createScaleNotes(), F: createScaleNotes(8, 0, 'F') };
export const degree = (position: string) => position === '8' ? '1' : position;

export type AppCard = {
  id: string;
  name: string;
  description?: string;
  href: string;
  preview: string | { starterTopic: string };
  tags?: string[];
  accent: string;
};

const baseUrl = import.meta.env.BASE_URL;
const withBase = (path: string) => `${baseUrl}${path.replace(/^\/+/, '')}`;

export const theoryCards: AppCard[] = [
  {
    id: 'amateur-music-theory',
    name: 'Amateur Music Theory: Pitch',
    href: withBase('amateur-music-theory/'),
    preview: withBase('previews/amateur-music-theory.png'),
    accent: '#e38b4a',
  },
  {
    id: 'amateur-music-arranging-theory',
    name: 'Amateur Music Theory: Arranging',
    href: withBase('amateur-music-arranging-theory/'),
    preview: { starterTopic: 'Arranging Foundations' },
    accent: '#8faedb',
  },
  {
    id: 'amateur-music-rhythm-theory',
    name: 'Amateur Music Theory: Rhythm',
    href: withBase('amateur-music-rhythm-theory/'),
    preview: { starterTopic: 'Rhythm Foundations' },
    accent: '#83b79a',
  },
  {
    id: 'amateur-music-timbre-theory',
    name: 'Amateur Music Theory: Timbre',
    href: withBase('amateur-music-timbre-theory/'),
    preview: { starterTopic: 'Timbre Foundations' },
    accent: '#b79acb',
  },
];

export const appCards: AppCard[] = [
  {
    id: 'student-notation',
    name: 'Student Notation',
    description: 'A music making sketchpad for exploring pitch, rhythm, and timbre.',
    href: withBase('student-notation/'),
    preview: withBase('previews/student-notation.png'),
    tags: ['Sketchpad'],
    accent: '#bb9b3b',
  },
  {
    id: 'singing-trainer',
    name: 'Singing Trainer',
    description: 'Visual pitch feedback for singing.',
    href: withBase('singing-trainer/'),
    preview: withBase('previews/singing-trainer.png'),
    tags: ['Visual'],
    accent: '#da7e9b',
  },
  {
    id: 'audiationer-trainer',
    name: 'Audiationer Trainer',
    description: 'Hear musical relationships through degrees, melodies, and chords.',
    href: withBase('audiationer-trainer/'),
    preview: withBase('previews/audiationer-trainer.png'),
    tags: ['Ear training'],
    accent: '#27b6a1',
  },
  {
    id: 'diatonic-compass',
    name: 'Diatonic Compass',
    description: 'A visual manipulative for understanding the relationships between Diatonic Modes.',
    href: withBase('diatonic-compass/'),
    preview: withBase('previews/diatonic-compass.png'),
    tags: ['Visual'],
    accent: '#27b6a1',
  },
  {
    id: 'simple-notation',
    name: 'Simple Notation',
    description: 'A scrolling musical sketchpad to watch and play along with.',
    href: withBase('simple-notation/'),
    preview: withBase('previews/simple-notation.png'),
    tags: ['Sketchpad'],
    accent: '#4d9b7f',
  },
  {
    id: 'visual-metronome',
    name: 'Visual Metronome',
    description: 'Several visuals depicting tempo and subdivisions.',
    href: withBase('visual-metronome/'),
    preview: withBase('previews/visual-metronome.png'),
    tags: ['Visual'],
    accent: '#829ae9',
  },
  {
    id: 'boomwhacker-video-builder',
    name: 'Boomwhacker Video Builder',
    description: 'A software to create scrolling note highways for boomwhackers.',
    href: withBase('boomwhacker-video-builder/'),
    preview: withBase('previews/boomwhacker-video-builder.png'),
    tags: ['Sketchpad'],
    accent: '#5b8ef0',
  },
  {
    id: 'grand-frequency-staff',
    name: 'Grand Frequency Staff',
    description: 'A visualization of the full range of human hearing.',
    href: withBase('grand-frequency-staff/'),
    preview: withBase('previews/grand-frequency-staff.png'),
    tags: ['Visual'],
    accent: '#8fa9ff',
  },
  {
    id: 'gfs-2',
    name: 'GFS 2',
    description: 'Compare instruments on the same pitch and hear how each harmonic shapes their sound.',
    href: withBase('gfs-2/'),
    preview: withBase('previews/gfs-2.svg'),
    tags: ['Visual', 'Ear training'],
    accent: '#66d6c4',
  },
];

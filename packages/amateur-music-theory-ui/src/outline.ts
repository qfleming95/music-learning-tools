import { lessonDefinitions } from './lessons';

export type OutlineRowType = 'course' | 'lesson';
export type OutlineRow = {
  id: string;
  type: OutlineRowType;
  title: string;
  body: string;
  code?: string;
  available?: boolean;
  variant?: 'game';
  children?: OutlineRow[];
};

export const rowTypeLabels: Record<OutlineRowType, string> = {
  course: 'Course',
  lesson: 'Lesson',
};

export const topLevelOutline: OutlineRow[] = [{
  id: 'pitch-introduction',
  type: 'course',
  code: '1',
  title: 'Introduction',
  body: 'Core pitch language and pitch placement.',
  children: lessonDefinitions.filter(lesson => lesson.code.startsWith('1.')).map((lesson) => ({
    id: `lesson-${lesson.code.replaceAll('.', '-')}`,
    type: 'lesson',
    code: lesson.code,
    title: lesson.title,
    body: lesson.body,
    variant: lesson.code === '1.6' ? 'game' : undefined,
  })),
}, {
  id: 'diatonic-scale',
  type: 'course',
  code: '2',
  title: 'The Diatonic Scale',
  body: '',
  children: [
    ...lessonDefinitions.filter(lesson => lesson.code.startsWith('2.')).map(({ code, title, body }) => ({
      code, title, body, available: true,
    })),
    { code: '2.2', title: 'Tonal Centers', body: '', available: false },
    { code: '2.3', title: 'Scale Degrees', body: '', available: false },
    { code: '2.4', title: 'Stable and Unstable Scale Degrees', body: '', available: false },
  ].map((lesson) => ({
    ...lesson,
    id: `lesson-${lesson.code.replaceAll('.', '-')}`,
    type: 'lesson',
  })),
}, {
  id: 'harmony',
  type: 'course',
  code: '3',
  title: 'Harmony',
  body: '',
  children: [
    ...lessonDefinitions.filter(lesson => lesson.code.startsWith('3.')).map(({ code, title, body }) => ({
      code, title, body, available: true,
    })),
    { code: '3.2', title: '3-Note Chords: Major & Minor', body: '', available: false },
  ].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).map((lesson) => ({
    ...lesson,
    id: `lesson-${lesson.code.replaceAll('.', '-')}`,
    type: 'lesson',
  })),
}];

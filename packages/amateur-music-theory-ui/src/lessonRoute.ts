import { getLessonDefinition } from './lessons';

export type LessonRoute =
  | { type: 'portal' }
  | { type: 'lesson'; lessonCode: string; sectionId?: string };

const movedSections: Partial<Record<string, string[]>> = {
  '1.2': ['1.3'],
  '1.3': ['1.4', '1.5', '1.6'],
  '1.4': ['1.5', '1.6', '2.1'],
  '1.5': ['1.6'],
  '3.2': ['3.3'],
  '3.3': ['3.4'],
};

export function parseLessonRoute(hash: string): LessonRoute {
  const match = hash.match(/^#?\/?lesson\/([^/]+)(?:\/([^/]+))?$/);
  if (!match) return { type: 'portal' };

  try {
    const code = decodeURIComponent(match[1]);
    const sectionId = match[2] ? decodeURIComponent(match[2]) : undefined;
    const movedTo = sectionId ? movedSections[code]?.find(target =>
      getLessonDefinition(target)?.sections.some(section => section.id === sectionId)) : undefined;
    return { type: 'lesson', lessonCode: movedTo ?? code, sectionId };
  } catch {
    return { type: 'portal' };
  }
}

export function lessonHref(lessonCode: string, sectionId?: string): string {
  const lessonPath = `#/lesson/${encodeURIComponent(lessonCode)}`;
  return sectionId ? `${lessonPath}/${encodeURIComponent(sectionId)}` : lessonPath;
}


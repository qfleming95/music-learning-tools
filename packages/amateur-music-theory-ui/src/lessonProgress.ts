export const lessonProgressKey = 'mlt:amateur-music-theory:completed-lessons';
const curriculumVersion = 5;

type ProgressStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type LessonProgressEntry = {
  readonly completed: boolean;
  readonly lastAttemptedAt: number | null;
};

export type LessonProgressByCode = Partial<Record<string, LessonProgressEntry>>;

function readSavedProgress(raw: string | null): LessonProgressByCode {
  let saved: unknown;
  try {
    saved = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }

  if (Array.isArray(saved)) {
    const entries = Object.fromEntries(saved
      .filter((code): code is string => typeof code === 'string')
      .map(code => [code === '1.4' ? '2.1' : code, { completed: true, lastAttemptedAt: null }]));
    return migrateSecondsGameProgress(migrateSecondsProgress(migrateHarmonyProgress(migratePitchNamingProgress(entries))));
  }
  if (!saved || typeof saved !== 'object') return {};

  const entries: Array<[string, LessonProgressEntry]> = [];
  for (const [code, value] of Object.entries(saved)) {
    if (!value || typeof value.completed !== 'boolean') continue;
    const timestamp = value.lastAttemptedAt;
    const lastAttemptedAt = typeof timestamp === 'number' && Number.isFinite(timestamp)
      && timestamp >= 0 && timestamp <= 8.64e15 ? timestamp : null;
    entries.push([code, { completed: value.completed, lastAttemptedAt }]);
  }
  const progress = Object.fromEntries(entries);
  const version = 'curriculumVersion' in saved ? saved.curriculumVersion : undefined;
  if (version === curriculumVersion) return progress;
  if (version === 4) return migrateSecondsGameProgress(progress);
  const migrated = version === 3 ? progress
    : migrateHarmonyProgress(version === 2 ? progress : migratePitchNamingProgress(progress));
  return migrateSecondsGameProgress(migrateSecondsProgress(migrated));
}

function migrateSecondsGameProgress(progress: LessonProgressByCode): LessonProgressByCode {
  if (!progress['1.5']?.completed || progress['1.6']) return progress;
  return { ...progress, '1.6': { completed: true, lastAttemptedAt: null } };
}

function migrateSecondsProgress(progress: LessonProgressByCode): LessonProgressByCode {
  if (!progress['1.4']?.completed || progress['1.5']) return progress;
  return { ...progress, '1.5': { completed: true, lastAttemptedAt: null } };
}

function migrateHarmonyProgress(progress: LessonProgressByCode): LessonProgressByCode {
  const { '3.2': fourthsAndFifths, '3.3': sixthsAndSevenths, ...migrated } = progress;
  if (fourthsAndFifths) migrated['3.3'] = fourthsAndFifths;
  if (sixthsAndSevenths) migrated['3.4'] = sixthsAndSevenths;
  return migrated;
}

function migratePitchNamingProgress(progress: LessonProgressByCode): LessonProgressByCode {
  const { '1.3': intervals, ...migrated } = progress;
  if (intervals) migrated['1.4'] = intervals;
  if (progress['1.2']?.completed) {
    migrated['1.3'] = { completed: true, lastAttemptedAt: null };
  }
  return migrated;
}

export function createLessonProgress(getStorage: () => ProgressStorage | null) {
  let progress: LessonProgressByCode = {};
  let sessionOnly = false;

  function read(): LessonProgressByCode {
    try {
      const storage = sessionOnly ? null : getStorage();
      if (storage) progress = readSavedProgress(storage.getItem(lessonProgressKey));
    } catch {
      sessionOnly = true;
    }
    return { ...progress };
  }

  function update(code: string, changes: Partial<LessonProgressEntry>): void {
    read();
    const entry = progress[code] ?? { completed: false, lastAttemptedAt: null };
    progress = { ...progress, [code]: { ...entry, ...changes } };
    try {
      if (!sessionOnly) getStorage()?.setItem(lessonProgressKey, JSON.stringify({ ...progress, curriculumVersion }));
    } catch {
      sessionOnly = true;
    }
  }

  function recordAttempt(code: string): void {
    update(code, { lastAttemptedAt: Date.now() });
  }

  function complete(code: string): void {
    update(code, { completed: true });
  }

  function clear(): void {
    progress = {};
    try {
      getStorage()?.removeItem(lessonProgressKey);
    } catch {
      sessionOnly = true;
    }
  }

  return { read, recordAttempt, complete, clear };
}

export const lessonProgress = createLessonProgress(() =>
  typeof window === 'undefined' ? null : window.localStorage,
);

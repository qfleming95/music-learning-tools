import type { LessonDefinition, LessonSection } from './lessons';

export type LessonResult = { score: number };

export type LessonSceneProps = {
  lesson: LessonDefinition;
  currentStep?: number;
  isPlaying?: boolean;
  volume?: number;
  resetSignal?: number;
  onSectionComplete?: () => void;
  onLessonComplete?: (result?: LessonResult) => void;
};
export type LessonSectionProps = {
  section: LessonSection;
  isPlaying: boolean;
  volume: number;
  hasRunningAudio?: () => boolean;
  ensureAudioContext: () => Promise<AudioContext | null>;
  onComplete?: (result?: LessonResult) => void;
};

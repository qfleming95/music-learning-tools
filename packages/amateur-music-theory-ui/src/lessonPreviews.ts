import { activities, scales } from './tonalLessons';
import { harmonyIntervalPlans } from './harmonyIntervals';
import { comparisonPairs, highIntroToneNotes, lowIntroColumns, lowIntroMelody, lowIntroToneNotes, pitchMatchExample } from './lesson11PitchData';
import { blackKeyIntroduction } from './lesson12BlackKeys';
import { octavePracticePairs } from './lesson12Cues';
import { letterPositionExamples } from './lesson12LetterPositions';
import { getIntervalCheckpoint, getIntervalQuestionNotes, intervalPlans, pitch } from './lesson13Intervals';
import { diatonicPattern, getScaleCheckpoint, scalePlans } from './lesson14Scale';
import { lineToneSpecs } from './linesSpacesCues';

type PreviewNote = { midi: number; x: number; width?: number; label?: string };
type SectionPreview = {
  notes: PreviewNote[];
  markedPairs?: readonly number[];
  pattern?: readonly number[];
};

function sequence(tones: readonly string[], showLabels = false): SectionPreview {
  return { notes: tones.map((tone, index) => ({
    midi: pitch(tone).midi,
    x: (index + 0.5) * 100 / tones.length,
    label: showLabels ? tone.replace('b', '♭').replace('#', '♯') : undefined,
  })) };
}

const letterTones = letterPositionExamples.map(example => example.toneNote).sort((a, b) => pitch(a).midi - pitch(b).midi);
const pitchPreviews: Record<string, SectionPreview> = {
  'musical-introduction': {
    notes: lowIntroMelody.flatMap(({ tone, startColumn, columns }) => tone ? [{
      midi: pitch(tone).midi, x: (startColumn + columns / 2) / lowIntroColumns * 100,
      width: columns / lowIntroColumns * 100,
    }] : []),
  },
  'lines-spaces': sequence(lineToneSpecs.slice(0, 6).map(([tone]) => tone)),
  'high-low': sequence([lowIntroToneNotes[0], highIntroToneNotes[0]]),
  'differentiate-pitches': sequence(comparisonPairs[0].toneNotes),
  'matching-pitches': sequence(pitchMatchExample.gridNotes),
  'letter-names': sequence(letterTones, true),
  'letter-cycle': sequence([...letterTones, 'A4'], true),
  octaves: sequence(octavePracticePairs[2].tones, true),
  'octave-numbers': sequence(['B4', 'C5'], true),
  'name-octaves': sequence(['A3', 'A4'], true),
  accidentals: sequence(blackKeyIntroduction, true),
  'naming-practice': sequence(['Bb4', 'Gb4', 'Db4'], true),
  'flat-practice': sequence(['Eb4', 'Ab4', 'Db4'], true),
  'sharp-practice': sequence(['Db4', 'Gb4', 'Ab4'], true),
};

export function getSectionPreview(id: string): SectionPreview | undefined {
  const round = activities.get(id)?.rounds[0];
  if (round) {
    const scale = scales[round.scale ?? 'C'];
    return { notes: [...round.melody].map((position, index) => ({
      midi: scale[Number(position) - 1].midi, x: (index + 0.5) * 100 / round.melody.length,
    })) };
  }
  const scale = scalePlans[id];
  if (scale) {
    // Use the last teaching example, before the lesson clears the board.
    const cueIndex = scale.cues.length - 1;
    const state = getScaleCheckpoint(scale, cueIndex, scale.cues[cueIndex].steps.length);
    return {
      notes: state.notes.map(note => ({
        midi: note.midi, x: (note.index + 0.5) * 100 / (diatonicPattern.length + 1),
      })),
      markedPairs: state.bracket ? [state.bracket[0]] : state.found,
      pattern: state.patternVisible ? diatonicPattern : undefined,
    };
  }

  const interval = intervalPlans[id] ?? harmonyIntervalPlans[id];
  if (interval) {
    for (const [cueIndex, cue] of interval.cues.entries()) {
      const question = cue.steps.find(step => step.kind === 'question');
      if (question) {
        return { notes: getIntervalQuestionNotes(question.question).map(note => ({ midi: note.midi, x: note.leftPercent })) };
      }
      if (cue.steps.some(step => step.kind === 'setup')) {
        const { notes } = getIntervalCheckpoint(interval, cueIndex, cue.steps.length);
        return { notes: notes.map(note => ({ midi: note.midi, x: note.leftPercent })) };
      }
    }
  }

  return pitchPreviews[id];
}

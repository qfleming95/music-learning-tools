import { describe, expect, it } from 'vitest';
import { createFeedbackCollector } from '../src/highway/feedbackCollector';

describe('sustained pitch coverage', () => {
  function grade(samples: number[]) {
    const collector = createFeedbackCollector();
    collector.startNote('n', {
      id: 'n', startTimeMs: 100, durationMs: 1000, midi: 60,
      startColumn: 0, endColumn: 1, color: 'blue', shape: 'oval', globalRow: 1,
    });
    samples.forEach((midi, i) => {
      if (midi) collector.recordPitchSample({ midi, timeMs: i * 50, clarity: 1, source: 'microphone' });
    });
    return collector.endNote('n');
  }

  it.each([0, 67])('does not bridge silence or off-target samples (%i)', middle => {
    expect(grade([0, 0, 60, ...Array(18).fill(middle), 60])).toMatchObject({
      pitchCoverage: 10, hitStatus: 'miss',
    });
  });

  it('credits only the actual note window', () => {
    expect(grade(Array(23).fill(60))).toMatchObject({ pitchCoverage: 100, hitStatus: 'hit' });
  });
});

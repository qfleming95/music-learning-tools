import { frequencyToMidi, midiToFrequency } from '@mlt/pitch-utils';
import { clamp, MAX_HZ, MAX_NOTE, MIN_NOTE, notes } from './harmonics';

export type Scale = 'pitch' | 'log' | 'linear' | 'tempo';
export const FLOOR_HZ = 20;
export const TOP = 44;
export const TEMPO_HEADER = 80;

export function staffAxis(scale: Scale, height: number) {
  const linear = scale === 'linear';
  const tempo = scale === 'tempo';
  const space = clamp(height - 54, 400, 920);
  const perOctave = space / Math.log2(12);
  const perHz = space / 3000;
  const y = (hz: number) => TOP + (linear
    ? (MAX_HZ - hz) * perHz
    : Math.log2(MAX_HZ / hz) * perOctave);
  const frequencyAt = (pixel: number) => linear
    ? MAX_HZ - (pixel - TOP) / perHz
    : MAX_HZ * 2 ** ((TOP - pixel) / perOctave);
  const midiAt = (pixel: number) => clamp(Math.round(frequencyToMidi(Math.max(FLOOR_HZ, frequencyAt(pixel)))), MIN_NOTE, MAX_NOTE);
  const bottom = y(FLOOR_HZ);
  const beatHeight = tempo ? 1199 * 1.65 : 1050;
  const beatY = (bpm: number) => beatHeight * (tempo
    ? (1200 - bpm) / 1199
    : Math.log(1200 / bpm) / Math.log(1200));
  const bpmAt = (pixel: number) => tempo
    ? 1200 - pixel / beatHeight * 1199
    : 1200 ** (1 - pixel / beatHeight);
  const calendarY = bottom + TEMPO_HEADER + beatHeight + 44;
  const grid = notes.map(midi => {
    const hz = midiToFrequency(midi);
    const center = y(hz);
    const start = y(midiToFrequency(midi + .5));
    const end = y(midiToFrequency(midi - .5));
    return { midi, hz, center, start, height: end - start };
  });

  // Thin labels separately from the mapping. The same frequency always has one Y position.
  const ticks = linear
    ? Array.from({ length: 100 }, (_, i) => MAX_HZ - 200 * i)
    : [20000, 16000, 12000, 10000, 8000, 6000, 5000, 4000, 3000, 2500, 2000, 1500, 1250,
       1000, 800, 600, 500, 400, 300, 250, 200, 150, 125, 100, 80, 60, 50, 40, 30, 25];
  let last = -Infinity;
  const labels = ticks.filter(f => {
    if (y(f) - last < 23 || y(f) > bottom - 18) return false;
    last = y(f);
    return true;
  });
  return { y, midiAt, frequencyAt, grid, labels, bottom, beatY, bpmAt, beatHeight, calendarY, linear, tempo };
}

export type Axis = ReturnType<typeof staffAxis>;

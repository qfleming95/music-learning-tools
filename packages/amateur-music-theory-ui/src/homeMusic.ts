import { scales } from './tonalLessons';

export function pitchY(position: string) {
  return (73 - scales.C[Number(position) - 1].midi) / 14;
}

export function nearestChoice(choices: string, y: number) {
  return [...choices].reduce((best, p) => Math.abs(pitchY(p) - y) < Math.abs(pitchY(best) - y) ? p : best);
}

// Low triads establish home. The last three questions give only an opening chord.
export function accompaniment(home: string, beat: number, length: number, sparse: boolean) {
  const tonic = home === '6' ? [45, 52, 60] : [48, 55, 64];
  if (beat === 0) return tonic;
  if (sparse) return [];
  if (beat === length - 2) return home === '6' ? [40, 47, 55] : [43, 50, 59];
  if (beat === length - 1) return tonic;
  return [];
}

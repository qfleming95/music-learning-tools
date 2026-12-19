import { midiToFrequency, midiToNoteName } from '@mlt/pitch-utils';
import { INSTRUMENTS, type Instrument } from '../data/instruments';

export const DURATION = 1.6;
export const FRAMES = 160;
export const MAX_HZ = 20_000;
export const PARTIALS = 12;
export const MIN_NOTE = 21;
export const MAX_NOTE = 108;

export const noteName = (midi: number) => midiToNoteName(midi, true).replace('b', '♭');
export const hz = (value: number) => value.toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}) + ' Hz';
export const notes = Array.from({ length: MAX_NOTE - MIN_NOTE + 1 }, (_, i) => MAX_NOTE - i);
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const maxHarmonic = (midi: number) => Math.min(PARTIALS, Math.floor(MAX_HZ / midiToFrequency(midi)));
export const db = (v: number) => 20 * Math.log10(Math.max(1e-8, v));

// Illustrative additive timbres. The picture and the audio use the very same envelopes.
function tone(id: string, attack: number, amplitudes: number[]) {
  const instrument = INSTRUMENTS.find(inst => inst.id === id)!;
  const piano = id === 'piano';
  const bands = amplitudes.map((amplitude, j) => {
    const envelope = new Float32Array(FRAMES + 1);
    for (let k = 1; k < FRAMES; k++) {
      const t = DURATION * k / FRAMES;
      const onset = Math.min(1, t / (attack * (1 + .047 * j)));
      const release = Math.min(1, (DURATION - t) / (piano ? .14 : .21 + j * .012));
      const strength = piano
        ? Math.exp(-t * (1.08 + j * .39))
        : (.9 + .07 * Math.sin(2.9 * t) + .03 * Math.cos(t * 26 + j)) *
          (1 + .08 * j * Math.exp(-((t - .115) ** 2) / .006)) * (1 - .09 * t);
      envelope[k] = amplitude * onset * release * strength;
    }
    return { number: j + 1, envelope, peak: Math.max(...envelope) };
  });
  const peak = Math.max(...bands.map(b => b.peak));
  const norm = Math.sqrt(bands.reduce((sum, b) => sum + b.peak ** 2, 0));
  return {
    ...instrument,
    name: id === 'bari-sax' ? 'Baritone sax' : instrument.name,
    bands: bands.map(b => ({
      number: b.number,
      peak: b.peak / peak,
      levels: b.envelope.map(v => v / peak),
      gains: b.envelope.map(v => v / norm),
    })),
  };
}

export const voices = [
  tone('flute', .105, [1, .23, .092, .027, .009, .006, .002, .001, .001, 0, 0, 0]),
  tone('clarinet', .056, [1, .035, .73, .026, .37, .024, .12, .015, .066, .009, .023, .006]),
  tone('bari-sax', .043, [.76, 1, .81, .59, .41, .37, .26, .23, .13, .09, .065, .039]),
  tone('piano', .008, [1, .65, .49, .38, .32, .18, .094, .064, .06, .044, .025, .017]),
];

export function inRange(instrument: Instrument, midi: number) {
  return midi >= instrument.minMidi && midi <= instrument.maxMidi;
}

export type Action = 'mute' | 'isolate';
export type BandState = 'muted' | 'isolated' | 'excluded' | 'on';

export function newMix() {
  return { muted: [] as number[], solo: 0 };
}

export function newTrack() {
  return { local: newMix(), group: newMix() };
}

export type Track = ReturnType<typeof newTrack>;

// Group actions are temporary overrides. Releasing them reveals the individual mix.
export function isolated(track: Track, limit: number): number {
  const { local, group } = track;
  if (group.solo && group.solo <= limit) return group.solo;
  return local.solo <= limit && !group.muted.includes(local.solo) ? local.solo : 0;
}

export function bandState(track: Track, n: number, limit: number): BandState {
  const solo = isolated(track, limit);
  if (solo === n) return 'isolated';
  if (track.group.muted.includes(n) || track.local.muted.includes(n)) return 'muted';
  return solo ? 'excluded' : 'on';
}

export function audible(track: Track, n: number, limit: number) {
  const state = bandState(track, n, limit);
  return state === 'isolated' || state === 'on';
}

function mute(mix: Track['local'], n: number, enabled: boolean) {
  mix.muted = mix.muted.filter(v => v !== n);
  if (enabled) mix.muted.push(n);
}

export function editOne(track: Track, action: Action, n: number, limit: number) {
  const { local, group } = track;
  const state = bandState(track, n, limit);
  if (action === 'isolate') {
    group.solo = 0;
    if (state !== 'isolated') mute(group, n, false);
    local.solo = state === 'isolated' ? 0 : n;
  } else {
    if (group.solo === n) group.solo = 0;
    if (local.solo === n) local.solo = 0;
    mute(group, n, false);
    mute(local, n, state !== 'muted');
  }
}

export function groupState(tracks: Track[], action: Action, n: number) {
  const count = tracks.filter(({ group }) => action === 'isolate'
    ? group.solo === n : group.solo !== n && group.muted.includes(n)).length;
  return count === 0 ? false : count === tracks.length ? true : 'mixed';
}

export function editGroup(tracks: Track[], action: Action, n: number) {
  const release = groupState(tracks, action, n) === true;
  for (const { group } of tracks) {
    if (action === 'isolate') group.solo = release ? 0 : n;
    else {
      if (group.solo === n) group.solo = 0;
      mute(group, n, !release);
    }
  }
}

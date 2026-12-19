import { midiToFrequency } from '@mlt/pitch-utils';
import { audible, DURATION, maxHarmonic, voices, type Track } from './harmonics';

type Gate = { voice: number; harmonic: number; node: GainNode; osc: OscillatorNode };

export function createPlayer(onFrame: (voice: number, time: number) => void) {
  let context: AudioContext | undefined;
  let gates: Gate[] = [];
  let frame = 0;
  let generation = 0;
  let limit = 0;

  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    const now = context?.currentTime ?? 0;
    for (const { node, osc } of gates) {
      node.gain.setTargetAtTime(0, now, .007);
      osc.stop(now + .04);
    }
    gates = [];
    onFrame(-1, 0);
  }

  // A second gain stage allows edits without interrupting a scheduled amplitude curve.
  function update(tracks: Track[]) {
    for (const { voice, harmonic, node } of gates) {
      node.gain.setTargetAtTime(audible(tracks[voice], harmonic, limit) ? 1 : 0, node.context.currentTime, .008);
    }
  }

  async function play(midi: number, order: number[], tracks: Track[], loop: () => boolean) {
    stop();
    if (!order.length) return;
    const session = generation;
    const ctx = context ??= new AudioContext();
    await ctx.resume();
    if (generation !== session) return;
    if (ctx.state !== 'running') throw new Error('Audio unavailable');
    const frequency = midiToFrequency(midi);
    limit = maxHarmonic(midi);
    const interval = DURATION + .18;

    function schedule(start: number) {
      gates = [];
      order.forEach((voice, index) => {
        const when = start + interval * index;
        for (const { number, peak, gains } of voices[voice].bands) {
          const f = frequency * number;
          if (!peak || number > limit || f >= ctx.sampleRate / 2) continue;
          const osc = ctx.createOscillator();
          const envelope = ctx.createGain();
          const node = ctx.createGain();
          osc.frequency.value = f;
          envelope.gain.setValueCurveAtTime(gains.map(v => v * .095), when, DURATION);
          node.gain.value = audible(tracks[voice], number, limit) ? 1 : 0;
          osc.connect(envelope).connect(node).connect(ctx.destination);
          osc.start(when);
          osc.stop(when + DURATION);
          gates.push({ voice, harmonic: number, node, osc });
        }
      });
    }

    let start = ctx.currentTime + .04;
    schedule(start);
    function tick() {
      if (session !== generation) return;
      const elapsed = Math.max(0, ctx.currentTime - start);
      const index = Math.floor(elapsed / interval);
      if (elapsed >= (order.length - 1) * interval + DURATION) {
        if (!loop()) {
          stop();
          return;
        }
        start = ctx.currentTime + .13;
        schedule(start);
        onFrame(order[0], 0);
      } else {
        onFrame(order[index], Math.min(DURATION, elapsed - interval * index));
      }
      frame = requestAnimationFrame(tick);
    }
    tick();
  }

  function destroy() {
    stop();
    void context?.close();
  }
  return { play, update, stop, destroy };
}

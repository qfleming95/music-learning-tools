export interface LessonNoteEnvelope {
  noteIds?: readonly string[];
  frequency: number;
  start: number;
  attackEnd: number;
  releaseStart?: number;
  end?: number;
  peak: number;
}

export function getLessonEnvelopeLevel(envelope: LessonNoteEnvelope, time: number): number {
  if (time < envelope.start || (envelope.end !== undefined && time >= envelope.end)) return 0;
  if (time < envelope.attackEnd) return Math.min(1, (time - envelope.start) / Math.max(0.001, envelope.attackEnd - envelope.start));
  if (envelope.releaseStart !== undefined && envelope.end !== undefined && time > envelope.releaseStart) {
    const progress = (time - envelope.releaseStart) / Math.max(0.001, envelope.end - envelope.releaseStart);
    return Math.pow(0.0001 / envelope.peak, progress);
  }
  return 1;
}

export function matchesLessonNote(envelope: LessonNoteEnvelope, frequency?: number | null, noteId?: string): boolean {
  return noteId !== undefined
    ? Boolean(envelope.noteIds?.includes(noteId))
    : frequency === null || (frequency !== undefined && Math.abs(envelope.frequency - frequency) < 0.1);
}

/** One live volume control per scene, after the individual note envelopes. */
export function createLessonAudioOutput() {
  let output: GainNode | null = null;
  const envelopes = new Map<GainNode, { context: AudioContext; envelope: LessonNoteEnvelope }>();
  type Listener = () => void;
  type Matches = (envelope: LessonNoteEnvelope) => boolean;
  const listeners = new Map<Listener, Matches>();
  const active = new Set<Listener>();
  let frame: number | null = null;

  function refresh(listener: Listener, matches: Matches): void {
    for (const { envelope } of envelopes.values()) {
      if (matches(envelope)) {
        active.add(listener);
        return;
      }
    }
    if (active.delete(listener)) listener(); // Clear the last visible fill.
  }

  function refreshListeners(): void {
    listeners.forEach((matches, listener) => refresh(listener, matches));
    if (active.size && frame === null) frame = requestAnimationFrame(tick);
  }

  function tick(): void {
    let expired = false;
    envelopes.forEach(({ context, envelope }, voice) => {
      if (envelope.end !== undefined && context.currentTime >= envelope.end) {
        envelopes.delete(voice);
        expired = true;
      }
    });
    if (expired) refreshListeners();
    active.forEach(listener => listener());
    frame = active.size ? requestAnimationFrame(tick) : null;
  }
  function setVolume(percent: number): void {
    if (output) output.gain.value = Number.isFinite(percent) ? Math.max(0, Math.min(1, percent / 100)) : 0;
  }
  return {
    setVolume,
    getFillLevel(frequency?: number | null, noteId?: string): number {
      if (frequency === undefined && noteId === undefined) return 0;
      let level = 0;
      envelopes.forEach(({ context, envelope }) => {
        if (matchesLessonNote(envelope, frequency, noteId)) level = Math.max(level, getLessonEnvelopeLevel(envelope, context.currentTime));
      });
      return level;
    },
    subscribe(listener: Listener, matches: Matches = () => true): () => void {
      listeners.set(listener, matches);
      refresh(listener, matches);
      if (active.size && frame === null) frame = requestAnimationFrame(tick);
      return () => {
        listeners.delete(listener);
        active.delete(listener);
        if (!active.size && frame !== null) { cancelAnimationFrame(frame); frame = null; }
      };
    },
    forget(voice: GainNode): void {
      const removed = envelopes.get(voice);
      envelopes.delete(voice);
      refreshListeners();
      // Remaining overlapping voices can change the level immediately.
      if (removed) active.forEach(listener => {
        if (listeners.get(listener)?.(removed.envelope)) listener();
      });
    },
    retune(voice: GainNode, frequency: number): void {
      const tracked = envelopes.get(voice);
      if (tracked && tracked.envelope.frequency !== frequency) {
        tracked.envelope.frequency = frequency;
        refreshListeners();
      }
    },
    release(voice: GainNode, seconds: number): void {
      const tracked = envelopes.get(voice);
      if (tracked) {
        tracked.envelope.releaseStart = tracked.context.currentTime;
        tracked.envelope.end = tracked.context.currentTime + seconds;
      }
    },
    connect(voice: GainNode, context: AudioContext, volume: number, envelope?: LessonNoteEnvelope): void {
      if (!output || output.context !== context) {
        output = context.createGain();
        output.connect(context.destination);
      }
      setVolume(volume);
      voice.connect(output);
      if (envelope) {
        envelopes.set(voice, { context, envelope });
        refreshListeners();
      }
    },
  };
}

export type LessonAudioOutput = ReturnType<typeof createLessonAudioOutput>;

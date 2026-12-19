export const voices: Record<string, [OscillatorType, number, number]> = {
  Wood: ['sine', 640, .065],
  'Beep 1': ['sine', 800, .1],
  'Beep 2': ['square', 600, .1],
  Blip: ['triangle', 1000, .07],
  'Bongos 1': ['sine', 150, .2],
  'Bongos 2': ['sine', 200, .2],
  Clap: ['sawtooth', 350, .12],
  'Cowbell 1': ['square', 800, .15],
  'Cowbell 2': ['triangle', 900, .15],
  Digital: ['square', 1200, .08],
};

export interface Rhythm {
  bpm: number;
  beats: number;
  microbeats: number;
  accent: boolean;
  currentSound: string;
  volume: number;
}

// Musical position is measured in beats. The display and scheduler both read
// this timeline, so a late animation frame never advances or delays a click.
export class Clock {
  private audio?: AudioContext;
  private master?: GainNode;
  private timer?: number;
  private origin = 0;
  private position = 0;
  private next = 0;
  private scheduled = new Map<AudioScheduledSourceNode, number>();
  private rhythm: Rhythm;
  running = false;

  constructor(settings: Rhythm) {
    this.rhythm = { ...settings };
  }

  private now() {
    return this.usingAudio ? this.audio!.currentTime : performance.now() / 1000;
  }

  private at(time: number) {
    return this.position + (time - this.origin) * this.rhythm.bpm / 60;
  }

  get beat() {
    return this.running ? Math.max(0, this.at(this.now())) : 0;
  }

  start() {
    if (this.running) return;
    if (!this.audio && typeof AudioContext !== 'undefined') {
      try {
        this.audio = new AudioContext();
        this.master = this.audio.createGain();
        this.master.connect(this.audio.destination);
        this.master.gain.value = this.rhythm.volume;
        this.audio.onstatechange = () => this.changeTimebase();
      } catch { /* Visual playback is available without an audio device. */ }
    }
    if (this.audio?.state === 'suspended') void this.audio.resume().catch(() => {});
    this.running = true;
    this.position = this.next = 0;
    this.usingAudio = this.audio?.state === 'running';
    this.origin = this.now() + .025;
    this.schedule();
    this.timer = window.setInterval(this.schedule, 22);
  }

  private usingAudio = false;
  private changeTimebase() {
    const active = this.audio?.state === 'running';
    if (!this.running || active === this.usingAudio) return;
    const previous = this.usingAudio ? this.audio!.currentTime : performance.now() / 1000;
    this.position = this.at(previous);
    this.usingAudio = active;
    this.origin = this.now();
    this.cancel();
    this.next = Math.max(0, Math.ceil(this.position * this.rhythm.microbeats));
    this.schedule();
  }

  update(settings: Rhythm) {
    const old = this.rhythm;
    if (this.master) this.master.gain.value = settings.volume;
    if (this.running && (old.bpm !== settings.bpm || old.beats !== settings.beats ||
        old.microbeats !== settings.microbeats || old.accent !== settings.accent ||
        old.currentSound !== settings.currentSound)) {
      const now = this.now();
      this.position = this.at(now);
      this.origin = now;
      this.cancel(now);
      this.next = Math.max(0, Math.floor(this.position * settings.microbeats) + 1);
    }
    this.rhythm = { ...settings };
    if (this.running) this.schedule();
  }

  private schedule = () => {
    if (!this.usingAudio || this.audio?.state !== 'running') return;
    const { microbeats, beats, accent, bpm } = this.rhythm;
    const now = this.audio.currentTime;
    // Skip missed ticks after browser throttling instead of replaying a backlog.
    this.next = Math.max(this.next, Math.ceil(this.at(now - .008) * microbeats));
    while (this.next <= this.at(now + .095) * microbeats) {
      const beat = this.next++ / microbeats;
      const when = this.origin + (beat - this.position) * 60 / bpm;
      this.click(Math.max(now, when), !Number.isInteger(beat), accent && beat % beats === 0);
    }
  };

  private click(time: number, sub: boolean, strong: boolean) {
    const ctx = this.audio!;
    const sound = this.rhythm.currentSound;
    const [wave, hz, length] = voices[sound];
    const duration = sub ? .035 : length;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(sub ? .22 : strong ? .9 : .6, time + .002);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    gain.connect(this.master!);
    let source: AudioScheduledSourceNode;
    if (!sub && sound === 'Clap') {
      const noise = ctx.createBufferSource();
      noise.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
      const data = noise.buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = strong ? 2100 : 1350;
      noise.connect(filter).connect(gain);
      source = noise;
    } else {
      const osc = ctx.createOscillator();
      osc.type = sub ? 'sine' : wave;
      const pitch = sub ? 480 : hz * (strong ? 1.5 : 1);
      osc.frequency.setValueAtTime(pitch, time);
      if (!sub && (sound === 'Wood' || sound.startsWith('Bongos'))) {
        osc.frequency.exponentialRampToValueAtTime(pitch * .55, time + .032);
      }
      osc.connect(gain);
      source = osc;
    }
    this.scheduled.set(source, time);
    source.onended = () => this.scheduled.delete(source);
    source.start(time);
    source.stop(time + duration);
  }

  private cancel(after = -Infinity) {
    for (const [source, time] of this.scheduled) {
      if (time > after) {
        source.stop();
        this.scheduled.delete(source);
      }
    }
  }

  stop() {
    this.running = false;
    window.clearInterval(this.timer);
    this.cancel();
  }

  destroy() {
    this.stop();
    if (this.audio) {
      this.audio.onstatechange = null;
      void this.audio.close().catch(() => {});
    }
  }
}

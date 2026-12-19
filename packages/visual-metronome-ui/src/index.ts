import template from './template.html?raw';
import './styles.css';
import { Clock, voices, type Rhythm } from './clock';
import { render, scenes, type Display, type Mode } from './scenes';

type Preferences = Rhythm & Display;
const key = 'visualMetronomePreferences.v1';
const modes = Object.keys(scenes) as Mode[];
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function preferences(): Preferences {
  let saved: Partial<Preferences> = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') ?? {}; } catch { /* Storage is optional. */ }
  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v),min,max) : fallback;
  const color = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v) ? v : fallback;
  return {
    mode: saved.mode && modes.includes(saved.mode) ? saved.mode : 'arc',
    bpm: num(saved.bpm, 96, 1, 420),
    beats: num(saved.beats, 4, 1, 12),
    microbeats: num(saved.microbeats, 1, 1, 4),
    volume: typeof saved.volume === 'number' ? clamp(saved.volume,0,1) : .25,
    accent: saved.accent !== false,
    currentSound: typeof saved.currentSound === 'string' && Object.hasOwn(voices,saved.currentSound)
      ? saved.currentSound : 'Wood',
    ballRadius: num(saved.ballRadius, 62, 12, 150),
    amplitude: num(saved.amplitude, 260, 20, 360),
    leftBarPrimary: color(saved.leftBarPrimary, '#ffce66'),
    rightBarPrimary: color(saved.rightBarPrimary, '#82e5c4'),
    showPath: saved.showPath !== false,
    canvasFlashEnabled: saved.canvasFlashEnabled === true,
  };
}

export type VisualMetronomeInstance = { destroy: () => void };

export function mountVisualMetronome(container: HTMLElement): VisualMetronomeInstance {
  container.innerHTML = template;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => container.querySelector<T>(selector)!;
  const root = find('#page');
  const base = import.meta.env.BASE_URL || '/';
  find<HTMLAnchorElement>('a').href = base.replace(/visual-metronome\/?$/, '') || '/';
  const settings = preferences();
  const clock = new Clock(settings);
  const controller = new AbortController();
  const { signal } = controller;
  const canvas = find<HTMLCanvasElement>('canvas');
  const ctx = canvas.getContext('2d')!;
  const dialog = find<HTMLDialogElement>('dialog');
  const meter = find('#meter');
  const play = find('#play');
  const bpm = find<HTMLSelectElement>('#bpm-select');
  const beats = find<HTMLSelectElement>('#beats');
  const voice = find<HTMLSelectElement>('#voice');
  const speed = find<HTMLInputElement>('#speed');
  const volume = find<HTMLInputElement>('#volume');
  const mute = find('#mute');
  let lastVolume = settings.volume || .25;
  let frame = 0;
  let previousTick = -1;
  let width = 0, height = 0;

  function draw() {
    const beat = clock.beat;
    const tick = Math.floor(beat * settings.microbeats) % (settings.beats * settings.microbeats);
    if (previousTick !== tick) {
      previousTick = tick;
      for (const [i, element] of Array.from(meter.children).entries()) {
        element.classList.toggle('current', i === Math.floor(tick/settings.microbeats));
        for (const [j, part] of Array.from(element.children).entries()) {
          part.classList.toggle('lit', i * settings.microbeats + j === tick);
        }
      }
    }
    if (width && height) render(ctx,width,height,settings,beat,clock.running);
  }

  function animate() {
    draw();
    if (clock.running) frame = requestAnimationFrame(animate);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    draw();
  }

  function toggle() {
    if (clock.running) {
      clock.stop();
      cancelAnimationFrame(frame);
    } else clock.start();
    play.textContent = clock.running ? 'Stop' : 'Start';
    play.classList.toggle('playing', clock.running);
    animate();
  }

  function sync(save = true) {
    clock.update(settings);
    bpm.value = speed.value = String(settings.bpm);
    beats.value = String(settings.beats);
    voice.value = settings.currentSound;
    volume.value = String(Math.round(settings.volume*100));
    find('output').textContent = volume.value + '%';
    mute.setAttribute('aria-pressed',String(!settings.volume));
    mute.title = settings.volume ? 'Mute' : 'Unmute';
    find('#tempo').textContent = settings.bpm + ' BPM';
    const [name, hint] = scenes[settings.mode];
    find('#visual-mode-title').textContent = name;
    find('#hint').textContent = hint;
    canvas.setAttribute('aria-label', name + ', ' + settings.beats + ' beats per bar');
    root.style.setProperty('--primary',settings.leftBarPrimary);
    root.style.setProperty('--secondary',settings.rightBarPrimary);
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === settings.mode));
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-value]')) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.value) === settings.microbeats));
    }
    if (meter.childElementCount !== settings.beats || meter.firstElementChild?.childElementCount !== settings.microbeats) {
      meter.innerHTML = ('<div>' + '<i></i>'.repeat(settings.microbeats) + '</div>').repeat(settings.beats);
      previousTick = -1;
    }
    draw();
    if (save) {
      try { localStorage.setItem(key, JSON.stringify({ version: 1, ...settings })); } catch { /* Private browsing. */ }
    }
  }

  function tempo(value: number) {
    settings.bpm = clamp(Math.round(value),1,420);
    sync();
  }

  let taps: number[] = [];
  function tap() {
    const now = performance.now();
    if (now - taps[taps.length-1] > 3000) taps = [];
    taps = [...taps.slice(-7), now];
    if (taps.length > 1) tempo(60000*(taps.length-1)/(now-taps[0]));
    find('#tap').animate([{background:'#ffce66'}, {background:'transparent'}], 240);
  }

  function focus() {
    const active = root.classList.toggle('focused');
    find('#focus').setAttribute('aria-pressed',String(active));
    find('#focus').title = active ? 'Exit focus (Esc)' : 'Focus mode (F)';
  }

  function choose(mode: Mode) {
    settings.mode = mode;
    sync();
  }

  for (let i=1;i<=420;i++) bpm.add(new Option(String(i)));
  for (let i=1;i<=12;i++) beats.add(new Option(String(i)));
  for (const name of Object.keys(voices)) voice.add(new Option(name));
  for (const mode of modes) {
    const [name, hint, path] = scenes[mode];
    const button = document.createElement('button');
    button.dataset.mode = mode;
    button.title = hint;
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>' + name;
    button.onclick = () => choose(mode);
    find('#modes').append(button);
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-value]')) {
    button.onclick = () => { settings.microbeats = Number(button.dataset.value); sync(); };
  }
  for (const [id, field] of [
    ['#primary','leftBarPrimary'], ['#secondary','rightBarPrimary'], ['#size','ballRadius'],
    ['#height','amplitude'], ['#toggle-path','showPath'], ['#flash','canvasFlashEnabled'], ['#accent','accent'],
  ] as const) {
    const input = find<HTMLInputElement>(id);
    if (input.type === 'checkbox') input.checked = Boolean(settings[field]);
    else input.value = String(settings[field]);
    input.oninput = () => {
      if (field === 'showPath' || field === 'canvasFlashEnabled' || field === 'accent') settings[field] = input.checked;
      else if (field === 'ballRadius' || field === 'amplitude') settings[field] = input.valueAsNumber;
      else settings[field] = input.value;
      sync();
    };
  }
  play.onclick = toggle;
  find('#tap').onclick = tap;
  find('#focus').onclick = focus;
  find('#customize').onclick = () => dialog.showModal();
  find('#minus').onclick = () => tempo(settings.bpm-1);
  find('#plus').onclick = () => tempo(settings.bpm+1);
  bpm.onchange = () => tempo(Number(bpm.value));
  speed.oninput = () => tempo(speed.valueAsNumber);
  beats.onchange = () => { settings.beats = Number(beats.value); sync(); };
  voice.onchange = () => { settings.currentSound = voice.value; sync(); };
  volume.oninput = () => {
    settings.volume = volume.valueAsNumber/100;
    if (settings.volume) lastVolume = settings.volume;
    sync();
  };
  mute.onclick = () => { settings.volume = settings.volume ? 0 : lastVolume; sync(); };
  window.addEventListener('keydown', event => {
    if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && root.classList.contains('focused')) { focus(); return; }
    if (event.target instanceof HTMLElement && event.target.matches('select,input,[contenteditable]')) return;
    if (key === ' ' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return;
    if (key === 'arrowup' || key === 'arrowdown') tempo(settings.bpm+(key === 'arrowup' ? 1 : -1));
    else if (!event.repeat && key === ' ') toggle();
    else if (!event.repeat && key === 't') tap();
    else if (!event.repeat && key === 'f') focus();
    else if (key === 'm') choose(modes[(modes.indexOf(settings.mode)+1)%modes.length]);
    else if (/^[1-8]$/.test(key)) choose(modes[Number(key)-1]);
    else return;
    event.preventDefault();
  }, {signal});

  play.textContent = 'Start';
  sync(false);
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    destroy() {
      if (signal.aborted) return;
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      clock.destroy();
      root.remove();
    },
  };
}

export const mount = mountVisualMetronome;
export default mountVisualMetronome;

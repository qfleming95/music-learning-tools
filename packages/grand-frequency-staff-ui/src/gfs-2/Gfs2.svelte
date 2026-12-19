<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import { midiToFrequency } from '@mlt/pitch-utils';
  import { staffAxis, TEMPO_HEADER, TOP, type Scale } from './axis';
  import {
    DURATION, FRAMES, MAX_NOTE, MIN_NOTE, bandState, clamp, db, editGroup, editOne,
    groupState, hz, inRange, isolated, maxHarmonic, newTrack, noteName, notes, voices,
    type Action,
  } from './harmonics';
  import { createPlayer } from './player';
  import LongCycles from './LongCycles.svelte';
  import PitchRuler from './PitchRuler.svelte';
  import Spectrum from './Spectrum.svelte';

  let midi = $state(60);
  let harmonic = $state(2);
  let scale = $state<Scale>('pitch');
  let opened = $state([true, true, true, false]);
  let tracks = $state(voices.map(() => newTrack()));
  let loop = $state(false);
  let cursor = $state(.38);
  let playing = $state(-1);
  let playTime = $state(0);
  let message = $state('');
  let piano = $state(true);
  let ranges = $state(true);
  let guides = $state(true);
  let gridLines = $state(true);
  let scroller: HTMLDivElement;
  let layers: HTMLDetailsElement;
  let height = $state(0);
  let header = $state(0);
  let probe = $state<number | null>(null);
  let view = $derived(height - header);
  let axis = $derived(staffAxis(scale, view));
  let fundamental = $derived(midiToFrequency(midi));
  let limit = $derived(maxHarmonic(midi));
  let partials = $derived(Array.from({ length: limit }, (_, i) => i + 1));
  let sounding = $derived(playing >= 0);
  let time = $derived(sounding ? playTime : cursor);
  let frame = $derived(Math.round(time / DURATION * FRAMES));
  let active = $derived(voices.map((_, i) => i).filter(i => opened[i] && inRange(voices[i], midi)));
  let selected = $derived(active.map(i => tracks[i]));
  let edited = $derived(tracks.some(t => t.group.solo || t.group.muted.length || t.local.solo || t.local.muted.length));
  let openCount = $derived(opened.filter(Boolean).length);
  const actions: Action[] = ['mute', 'isolate'];
  const label = (action: Action) => action === 'mute' ? 'Mute' : 'Isolate';

  const player = createPlayer((voice, elapsed) => {
    playing = voice;
    playTime = elapsed;
  });

  async function play(i?: number) {
    if (sounding && (i === undefined || playing === i)) {
      player.stop();
      return;
    }
    message = '';
    try {
      await player.play(midi, i === undefined ? active : [i], tracks, () => loop);
    } catch {
      player.stop();
      message = 'Playback unavailable. Check your browser’s audio permissions.';
    }
  }

  function edit(action: Action, i?: number) {
    if (i === undefined) editGroup(selected, action, harmonic);
    else editOne(tracks[i], action, harmonic, limit);
    player.update(tracks);
  }

  function clear() {
    tracks.forEach((_, i) => tracks[i] = newTrack());
    player.update(tracks);
  }

  function jump(to: string) {
    let y = 0;
    switch (to) {
      case 'pitch': y = axis.y(fundamental) - view + 38; break;
      case 'harmonic': y = axis.y(fundamental * harmonic) - view / 2; break;
      case 'tempo': y = axis.bottom + header; break;
      case 'beat': y = axis.bottom + TEMPO_HEADER + axis.beatY(120) - view / 2; break;
      case 'time': y = axis.calendarY + header; break;
    }
    scroller.scrollTop = Math.max(0, y);
  }

  function choose(n: number, follow = false) {
    player.stop();
    midi = clamp(n, MIN_NOTE, MAX_NOTE);
    harmonic = Math.min(harmonic, limit);
    if (follow) jump('pitch');
  }

  function inspect(n: number, at?: number) {
    harmonic = n;
    if (at !== undefined && !sounding) cursor = at;
    const offset = axis.y(n * fundamental) - scroller.scrollTop;
    if (offset < 8 || offset > view - 8) jump('harmonic');
  }

  async function changeScale(next: Scale) {
    const old = axis;
    const center = scroller.scrollTop + view / 2;
    const anchor = old.frequencyAt(center);
    const bpm = old.bpmAt(center - old.bottom - TEMPO_HEADER);
    scale = next;
    await tick();
    if (next === 'tempo') jump('beat');
    else if (old.tempo || center < old.bottom && Math.abs(old.y(fundamental) - center) <= view / 2) jump('pitch');
    else if (center < old.bottom) scroller.scrollTop = axis.y(anchor) - view / 2;
    else if (center < old.calendarY) scroller.scrollTop = axis.bottom + TEMPO_HEADER + axis.beatY(bpm) - view / 2;
    else scroller.scrollTop += axis.calendarY - old.calendarY;
  }

  function toggle(i: number) {
    if (opened[i] && openCount === 1) return;
    player.stop();
    opened[i] = !opened[i];
  }

  function level(i: number) {
    if (!inRange(voices[i], midi)) return 'Out of range';
    const state = bandState(tracks[i], harmonic, limit);
    if (state === 'muted') return 'Muted';
    if (state === 'excluded') return 'Only H' + isolated(tracks[i], limit);
    const band = voices[i].bands[harmonic - 1];
    if (!band.peak) return 'No H' + harmonic;
    const power = db(band.levels[frame]);
    return (power < -48 ? '≤−48' : Math.round(power)) + ' dB';
  }

  function closeMenu(event: Event) {
    if (layers && !layers.contains(event.target as Node)) layers.open = false;
  }

  let positioned = false;
  $effect(() => {
    if (positioned || !height || !header) return;
    positioned = true;
    untrack(() => jump('pitch'));
  });
  onDestroy(player.destroy);
</script>

<svelte:window onpagehide={player.stop} onpointerdown={closeMenu}
  onkeydown={e => { if (e.key === 'Escape') layers.open = false; }} />
<svelte:document onvisibilitychange={() => { if (document.hidden) player.stop(); }} />

{#snippet playIcon(stop: boolean)}
  <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    {#if stop}<rect x="2" y="2" width="12" height="12" rx="2" />
    {:else}<path d="M3 1.8a.8.8 0 0 1 1.2-.7l10 6.2a.82.82 0 0 1 0 1.4l-10 6.2a.8.8 0 0 1-1.2-.7Z" />{/if}
  </svg>
{/snippet}

<main class="gfs2">
  <header>
    <div class="brand">
      <a href="../" aria-label="Back to Music Learning Tools" title="Music Learning Tools"></a>
      <h1>GFS 2</h1>
    </div>
    <div class="navigation">
      <select aria-label="Jump to a region" onchange={e => { jump(e.currentTarget.value); e.currentTarget.value = ''; }}>
        <option disabled selected value="">Jump to…</option>
        <option value="top">20,000 Hz</option>
        <option value="harmonic">Selected harmonic</option>
        <option value="pitch">Selected pitch</option>
        <option value="tempo">Pitch to rhythm</option>
        <option value="beat">120 BPM</option>
        <option value="time">Minutes to a lifetime</option>
      </select>
      <select aria-label="Vertical axis" value={scale} onchange={e => changeScale(e.currentTarget.value as Scale)}>
        <option value="pitch">Pitch grid</option>
        <option value="log">Log Hz</option>
        <option value="linear">Linear Hz</option>
        <option value="tempo">Linear BPM</option>
      </select>
      <details bind:this={layers}>
        <summary>Layers</summary>
        <div class="popover">
          <label><input type="checkbox" bind:checked={gridLines} />Pitch grid</label>
          <label><input type="checkbox" bind:checked={piano} />Piano keys</label>
          <label><input type="checkbox" bind:checked={ranges} />Instrument ranges</label>
          <label><input type="checkbox" bind:checked={guides} />Harmonic guides</label>
        </div>
      </details>
    </div>
    <div class="transport">
      <label><input type="checkbox" bind:checked={loop} /> Loop</label>
      <button class="primary" disabled={!active.length} onclick={() => play()}>
        {@render playIcon(sounding)} {sounding ? 'Stop' : 'Play in turn'}
      </button>
    </div>
  </header>

  <div class="tools">
    <div class="choice">
      <div class="stepper">
        <button disabled={midi === MIN_NOTE} aria-label="Down one semitone" onclick={() => choose(midi - 1, true)}>−</button>
        <select aria-label="Concert pitch" value={midi} onchange={e => choose(+e.currentTarget.value, true)}>
          {#each notes as n}<option value={n}>{noteName(n)}</option>{/each}
        </select>
        <button disabled={midi === MAX_NOTE} aria-label="Up one semitone" onclick={() => choose(midi + 1, true)}>+</button>
      </div>
      <output>{hz(fundamental)}</output>
    </div>
    <div class="choice partial">
      <select aria-label="Harmonic" value={harmonic} onchange={e => inspect(+e.currentTarget.value)}>
        {#each partials as n}<option value={n}>{n === 1 ? 'H1 · Fundamental' : 'Harmonic ' + n}</option>{/each}
      </select>
      <output>{hz(fundamental * harmonic)}</output>
    </div>
    <div class="batch" role="group" aria-label={'H' + harmonic + ' in all open instruments in range'}>
      {#each actions as action}
        <button disabled={!active.length} aria-pressed={groupState(selected, action, harmonic)}
          onclick={() => edit(action)}>{label(action)} in all</button>
      {/each}
      <button class="clear" disabled={!edited} onclick={clear}>Clear edits</button>
    </div>
  </div>

  {#if message}<div class="notice" role="alert">{message}</div>{/if}
  <div class="scroll" bind:this={scroller} bind:clientHeight={height} role="region" aria-label="Frequency staff"
    onscroll={() => probe = null}>
    <div class="board" style:--count={openCount}
      style:--tracks={opened.map(open => open ? 'minmax(0,1fr)' : 'var(--fold)').join(' ')}>
      <div class="pitch-area">
        <div class="heads columns" bind:clientHeight={header}>
          <div class="left-head">
            <span>Concert pitch</span>
            <div>Note <span>Hz</span></div>
          </div>
          {#each voices as voice, i}
            {@const ready = inRange(voice, midi)}
            {@const state = bandState(tracks[i], harmonic, limit)}
            <div class="voice" class:folded={!opened[i]} style:--color={voice.color}>
              {#if opened[i]}
                <div class="name">
                  <button class="audition" class:live={playing === i} disabled={!ready}
                    aria-label={(playing === i ? 'Stop ' : 'Play ') + voice.name} onclick={() => play(i)}>
                    {@render playIcon(playing === i)} {voice.name}
                  </button>
                  <button class="collapse" aria-label={'Collapse ' + voice.name} title="Show range only"
                    disabled={openCount === 1} onclick={() => toggle(i)}>−</button>
                </div>
                <div class="info">
                  <span>{noteName(voice.minMidi)}–{noteName(voice.maxMidi)}</span>
                  <span>H{harmonic} &nbsp;{level(i)}</span>
                </div>
                <div class="edits">
                  {#each actions as action}
                    <button aria-label={label(action) + ' H' + harmonic + ' on ' + voice.name}
                      aria-pressed={state === (action === 'mute' ? 'muted' : 'isolated')}
                      disabled={!ready} onclick={() => edit(action, i)}>{label(action)}</button>
                  {/each}
                </div>
              {:else}
                <button class="expand" aria-label={'Expand ' + voice.name} onclick={() => toggle(i)}>
                  <span>+</span>{voice.name}
                </button>
              {/if}
            </div>
          {/each}
          <div class="right-head" title="Harmonic number">H</div>
        </div>
        <div class="field columns" style:height={axis.bottom + 'px'} style:--time={time / DURATION * 100 + '%'}
          onpointermove={e => probe = e.clientY - e.currentTarget.getBoundingClientRect().top}
          onpointerleave={() => probe = null}>
          <div class="lines" aria-hidden="true">
            {#each axis.labels as f}
              <div class="rule" style:top={axis.y(f) + 'px'}></div>
            {/each}
            {#if gridLines}
              {#each axis.grid as row}
                {#if row.height > 4 || row.midi % 12 === 0}
                  <div class="rule note" class:octave={row.midi % 12 === 0} style:top={row.center + 'px'}></div>
                {/if}
              {/each}
            {/if}
            <div class="top-label">20,000 Hz &nbsp; / &nbsp; Upper limit of typical hearing</div>
            <div class="selected" style:top={axis.y(fundamental) + 'px'}></div>
            {#if guides}
              {#each partials as n}
                <div class="guide" class:chosen={n === harmonic} style:top={axis.y(n * fundamental) + 'px'}></div>
              {/each}
            {/if}
          </div>
          <PitchRuler {axis} {midi} {piano} {scale} onPitch={n => choose(n)} />
          {#each voices as voice, i}
            <Spectrum {voice} {axis} {fundamental} {harmonic} {limit} {ranges}
              expanded={opened[i]} playable={inRange(voice, midi)} live={playing === i}
              track={tracks[i]} onInspect={inspect} onPitch={n => choose(n)} />
          {/each}
          <div class="rail">
            {#each partials as n}
              {@const py = axis.y(n * fundamental)}
              {@const stride = Math.max(1, Math.ceil(23 / (py - axis.y((n + 1) * fundamental))))}
              {#if n === harmonic || ((n - 1) % stride === 0 && Math.abs(py - axis.y(harmonic * fundamental)) >= 20)}
                <button style:top={py + 'px'} aria-pressed={n === harmonic}
                  aria-label={'Select harmonic ' + n} onclick={() => inspect(n)}>H{n}</button>
              {/if}
            {/each}
          </div>
          {#if probe !== null && probe >= TOP && probe <= axis.bottom}
            <div class="probe" style:top={probe + 'px'} aria-hidden="true">
              <span>{hz(axis.frequencyAt(probe))}</span>
            </div>
          {/if}
        </div>
      </div>
      <LongCycles {axis} />
    </div>
  </div>

  <footer>
    <span class="key"><i></i>Synthesized tones</span>
    <label>Time
      <input type="range" min="0" max={DURATION} step="0.01" value={time} aria-label="Seconds after note onset"
        oninput={e => { const next = e.currentTarget.valueAsNumber; player.stop(); cursor = next; }} />
      <output aria-live="off">{time.toFixed(2)} / {DURATION} s</output>
    </label>
    <span class="meter">−48 dB <i></i> Peak (0 dB)</span>
  </footer>
</main>

<style>
  :global(body) { margin: 0; }
  .gfs2, .gfs2 :global(*) { box-sizing: border-box; }
  .gfs2 {
    --ink: #ecf2fa;
    --muted: #a7bbcf;
    --border: #2b3a4b;
    --gold: #ffc878;
    --mint: #76e1cc;
    --panel: #121f2c;
    --axis: 151px;
    --rail: 53px;
    --fold: 69px;
    --lane: 188px;
    color-scheme: dark;
    color: var(--ink);
    font: 14px/1.35 system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    background: #0c1520;
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .gfs2 :global(:focus-visible) { outline: 2px solid var(--gold); outline-offset: -2px; }
  button, select, summary {
    cursor: pointer;
    font: inherit;
    font-weight: 550;
    color: var(--ink);
    background: #1b2b3c;
    border: 1px solid #36485a;
    border-radius: 8px;
    padding: 0 11px;
    min-height: 35px;
    white-space: nowrap;
  }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 7px; }
  button:disabled { opacity: .43; cursor: default; }
  button:enabled:hover, summary:hover, select:hover { background: #293e52; }
  button[aria-pressed=true], button[aria-pressed=true]:hover {
    color: #261d12;
    background: var(--gold);
    border-color: var(--gold);
  }
  .batch button[aria-pressed=mixed] { border: 1px dashed var(--gold); color: var(--gold); }
  .batch button[aria-pressed=true]::before, .edits button[aria-pressed=true]::before { content: '✓'; }
  select { padding-right: 4px; }
  label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  input { accent-color: var(--mint); margin: 0; cursor: pointer; }
  input[type=checkbox] { width: 16px; height: 16px; }
  header, .tools, .navigation, .transport, .brand, .choice, .batch, footer {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  header, .tools, footer {
    padding: 10px 18px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }
  header { position: relative; z-index: 9; gap: 24px; }
  h1 { margin: 0; font-size: 20px; font-weight: 680; letter-spacing: -.03em; white-space: nowrap; }
  .brand a {
    width: 32px; height: 32px; background: var(--mint);
    mask: url('../assets/home-icon.svg') center/19px no-repeat;
  }
  .brand a:hover { background: #fff; }
  .navigation { gap: 6px; }
  .navigation select:first-child { width: 108px; }
  .navigation select, summary { background: #101b27; font-size: 13px; font-weight: 500; }
  details { position: relative; }
  summary { display: flex; align-items: center; gap: 12px; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary::after { content: ''; width: 6px; height: 6px; border-right: 1px solid; border-bottom: 1px solid; transform: translateY(-2px) rotate(45deg); }
  .popover {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    padding: 8px;
    background: #1a2939;
    border: 1px solid #405368;
    border-radius: 10px;
    box-shadow: 0 14px 40px #06121e66;
    min-width: 200px;
  }
  .popover label { width: 100%; padding: 9px; gap: 10px; }
  .popover label:hover { background: #263b4d; }
  .transport { margin-left: auto; gap: 17px; }
  .primary { min-width: 128px; background: var(--mint); color: #102d2b; border-color: transparent; font-weight: 690; }
  .primary:enabled:hover { background: #a0edde; }
  .tools { background: var(--panel); gap: 12px 24px; flex-wrap: wrap; }
  .stepper { display: flex; border: 1px solid #40556b; border-radius: 8px; }
  .stepper > * { background: #1d3043; border: 0; padding-inline: 10px; border-radius: 0; min-height: 33px; }
  .stepper button { font-size: 19px; }
  .stepper button:first-child { border-radius: 7px 0 0 7px; }
  .stepper button:last-child { border-radius: 0 7px 7px 0; }
  .stepper select { font-size: 16px; font-weight: 700; color: var(--mint); padding-right: 2px; }
  .choice output { font-weight: 600; white-space: nowrap; min-width: 86px; }
  .partial { padding-left: 23px; border-left: 1px solid #36485a; }
  .partial select { color: var(--gold); font-weight: 650; }
  .batch { margin-left: auto; gap: 6px; }
  .batch button { font-size: 13px; }
  .clear { background: transparent; color: var(--muted); border-color: transparent; }
  .notice { color: var(--gold); padding: 5px 15px; font-size: 13px; }
  .scroll {
    min-height: 0;
    flex: 1;
    overflow: auto;
    position: relative;
    container-type: inline-size;
    scrollbar-color: #4a6074 #0d1620;
    overscroll-behavior: contain;
    overflow-anchor: none;
    scroll-padding-top: 115px;
    scroll-padding-inline: var(--axis) var(--rail);
  }
  .board { min-width: calc(var(--axis) + var(--rail) + var(--lane) * var(--count) + var(--fold) * (4 - var(--count))); }
  .columns { display: grid; grid-template-columns: var(--axis) var(--tracks) var(--rail); }
  .heads {
    position: sticky; top: 0; z-index: 6;
    background: var(--panel);
    border-bottom: 1px solid #3b4c5e;
    box-shadow: 0 8px 20px #08101b42;
  }
  .left-head, .right-head, .rail { position: sticky; z-index: 4; background: var(--panel); color: var(--muted); }
  .left-head {
    left: 0; display: flex; flex-direction: column; justify-content: space-between;
    padding: 14px 12px 9px;
    font-size: 12px; font-weight: 600; border-right: 1px solid var(--border);
  }
  .left-head div { display: flex; justify-content: space-between; margin-right: 22px; }
  .right-head, .rail { right: 0; border-left: 1px solid var(--border); }
  .right-head { display: flex; align-items: end; justify-content: center; font-size: 12px; padding-bottom: 9px; }
  .voice {
    box-shadow: inset 0 3px var(--color);
    min-width: 0;
    padding: 6px 12px 9px;
    background: color-mix(in srgb, var(--color) 4%, var(--panel));
    border-left: 1px solid var(--border);
  }
  .voice.folded { padding: 0; }
  .name, .info, .edits { display: flex; align-items: center; justify-content: space-between; }
  .audition, .collapse, .expand {
    background: transparent; color: var(--color); font-weight: 650;
    border: none; min-height: 31px; padding-inline: 4px;
  }
  .audition { font-size: 15px; }
  .audition.live, .audition.live:hover { color: #081522; background: var(--color); }
  .collapse { color: var(--muted); font-size: 19px; width: 30px; }
  .expand { flex-direction: column; width: 100%; height: 100%; font-size: 12px; white-space: normal; overflow-wrap: anywhere; }
  .expand span { font-size: 20px; }
  .info { color: var(--muted); font-size: 12px; padding: 1px 3px 7px; }
  .info span:last-child { color: #d6e2ee; }
  .edits { gap: 6px; }
  .edits button { flex: 1; min-height: 28px; padding: 0 4px; gap: 3px; font-size: 12px; }
  .field { position: relative; isolation: isolate; background: #0c1520; }
  .lines { position: absolute; inset: 0; pointer-events: none; }
  .lines > div { position: absolute; width: 100%; }
  .probe {
    position: absolute;
    left: var(--axis); right: var(--rail);
    height: 1px; background: #d1e5ff50;
    z-index: 2; pointer-events: none;
  }
  .probe span {
    position: absolute;
    right: 4px; bottom: 6px;
    border-radius: 4px; padding: 2px 6px;
    background: #263a50; color: white; font-size: 12px;
  }
  .rule { height: 1px; background: #243240; }
  .note { background: #1c2937; }
  .octave { background: #36475e; }
  .selected { height: 15px; background: #ffc87819; transform: translateY(-50%); }
  .guide { border-top: 1px dashed #89a1b254; }
  .guide.chosen { border-color: #ffbe6885; }
  .top-label { padding: 13px 0 0 calc(var(--axis) + 14px); font-size: 13px; color: #b6d1e7; font-weight: 600; }
  .rail button {
    position: absolute; left: 50%; transform: translate(-50%, -50%); min-height: 20px;
    width: 85%; font-size: 11px; border: 0; padding: 0; background: transparent; color: var(--muted);
  }
  .rail button[aria-pressed=true] { background: var(--gold); color: #241909; }
  footer { color: var(--muted); font-size: 12px; border-top: 1px solid var(--border); justify-content: space-between; gap: 5%; }
  footer label { flex: 1; max-width: 700px; gap: 12px; white-space: nowrap; }
  footer input { width: 100%; min-width: 40px; }
  footer output { min-width: 6.1em; color: var(--ink); }
  .key, .meter { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  .key i { width: 9px; height: 9px; border-radius: 50%; background: var(--mint); }
  .meter i { height: 6px; width: 66px; background: linear-gradient(90deg, #223240, var(--mint)); border-radius: 4px; }

  @media (max-width: 940px) {
    .gfs2 { --lane: 170px; --rail: 44px; --fold: 61px; --axis: 143px; }
    header, .tools, footer { padding: 7px 10px; }
    .voice { padding-inline: 6px; }
    .tools { gap: 6px 12px; }
    .partial { border: none; padding: 0; }
    .choice { gap: 6px; }
    .choice output { font-size: 12px; min-width: unset; }
    .batch button { padding-inline: 7px; font-size: 12px; }
    .navigation { gap: 4px; }
  }
  @media (max-width: 815px) {
    header { gap: 9px; flex-wrap: wrap; }
    .brand { gap: 3px; }
    .transport { gap: 9px; }
    .primary { min-width: 113px; }
    .batch { margin-left: 0; }
    .meter { display: none; }
    .tools { justify-content: space-between; }
  }
  @media (max-width: 705px) {
    .navigation { order: 3; flex-basis: 100%; }
    .navigation select { flex: 1; min-width: 0; width: 100px; }
    .tools { display: grid; grid-template-columns: 1fr 1fr; }
    .batch { grid-column: 1/-1; }
    .batch button { flex: 1; }
    .choice { flex-direction: column; align-items: stretch; text-align: center; gap: 2px; }
    .choice select { flex: 1; text-align: center; font-size: 13px; min-width: 0; }
    .choice option { font-size: 15px; }
    .stepper > * { padding-inline: 8px; }
  }
  @media (max-width: 640px) {
    .gfs2 { --axis: 115px; --rail: 38px; --fold: 58px; }
    .voice { padding-top: 5px; padding-bottom: 7px; }
    .left-head { padding-inline: 5px; }
    .left-head div { margin-right: 12px; }
    .audition { font-size: 14px; }
    .edits button { min-height: 34px; }
    .transport { font-size: 13px; }
    footer { gap: 10px; font-size: 11px; }
    footer label { gap: 5px; }
    .key { gap: 4px; }
    .key i { display: none; }
  }
  @media (max-height: 575px) {
    .gfs2 { height: auto; min-height: 100dvh; overflow: visible; }
    .scroll { flex: none; height: 70dvh; min-height: 285px; }
  }
</style>

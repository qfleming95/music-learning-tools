<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { createLessonClock, createLessonAudioOutput, createLessonPianoVoice, lessonGridAppearance } from '@mlt/lesson-kit';
  import { fullRowData } from '@mlt/pitch-data';
  import { PitchGrid } from '@mlt/ui-components/canvas';
  import LessonAvatarDock from './LessonAvatarDock.svelte';
  import Lesson11NoteFace from './Lesson11NoteFace.svelte';
  import { cancelLessonAvatarSpeech, speakWithLessonAvatar, setLessonAvatarThinking } from './lessonAvatar';
  import type { LessonSectionProps } from './lessonScene';
  import { activities, scales, degree } from './tonalLessons';
  import { accompaniment, nearestChoice, pitchY } from './homeMusic';

  let { section, isPlaying, volume, ensureAudioContext, hasRunningAudio, onComplete }: LessonSectionProps = $props();
  const activity = untrack(() => activities.get(section.id)!);
  const { id, rounds } = activity;
  const game = id === 'find-home';
  const moving = id === 'moving-home';
  const drag = id === 'finding-home';
  const clock = createLessonClock();
  const output = createLessonAudioOutput();
  const voices = new Set<ReturnType<typeof createLessonPianoVoice>>();
  const explored = new Set<string>();
  let context: AudioContext;
  let disposed = false;
  let ready = $state(false);
  let busy = $state(false);
  let speech = $state('Ready to listen?');
  let mode = $state<'start' | 'listen' | 'ask' | 'explore' | 'compare' | 'move' | 'guess'>('start');
  let index = $state(0);
  let line = $state('');
  let active = $state(-1);
  let singing = $state('');
  let ring = $state('');
  let target = $state('');
  let pointer = $state<number | null>(null);
  let board: HTMLDivElement;
  let width = $state(0);
  let height = $state(0);
  const round = $derived(rounds[index]);
  const choices = $derived(round.choices ?? '1234567');
  const bank = $derived(moving || game || mode === 'explore');
  const viewport = $derived({
    startRow: fullRowData.findIndex(r => r.midi === 72),
    endRow: fullRowData.findIndex(r => r.midi === 60),
    zoomLevel: 1, containerWidth: width, containerHeight: height,
  });
  const name = (p: string) => scales.C[Number(p) - 1].label.slice(0, -1);
  function silence() {
    for (const voice of voices) {
      voice.oscillator.stop();
      voice.gain.disconnect();
    }
    voices.clear();
  }
  $effect(() => output.setVolume(volume));
  $effect(() => {
    clock.setPaused(!isPlaying);
    if (!isPlaying) { silence(); pointer = null; }
  });
  $effect(() => setLessonAvatarThinking(!busy && mode !== 'start'));
  onDestroy(() => {
    disposed = true;
    clock.cancel();
    silence();
    cancelLessonAvatarSpeech();
  });

  async function wait(ms: number) {
    if (disposed || !await clock.wait(ms) || disposed) throw new Error('Section closed');
  }
  async function run(action: () => Promise<void>) {
    if (busy || disposed || !isPlaying) return;
    busy = true;
    try {
      const audio = await ensureAudioContext();
      if (disposed) return;
      if (!audio) throw new Error('Audio unavailable');
      context = audio;
      await wait(0);
      await action();
    } catch (error) {
      if (!disposed) {
        console.warn('Tonal centers playback', error);
        speech = 'Let’s try that again. Press Start to listen.';
        mode = 'start';
      }
    } finally { busy = false; }
  }
  async function say(words: string) {
    speech = words;
    await Promise.all([
      speakWithLessonAvatar(words, { rate: 0.92, lang: 'en-CA' }).catch(() => {}),
      wait(Math.max(950, words.length * 46)),
    ]);
    await wait(180);
  }
  function sound(midi: number, duration = 0.42, quiet = false) {
    const voice = createLessonPianoVoice(context, 440 * 2 ** ((midi - 69) / 12), context.currentTime, duration);
    if (quiet) {
      const trim = context.createGain();
      trim.gain.value = 0.32;
      voice.gain.connect(trim);
      output.connect(trim, context, volume);
    } else output.connect(voice.gain, context, volume);
    voices.add(voice);
    voice.oscillator.onended = () => { voices.delete(voice); voice.gain.disconnect(); };
    voice.oscillator.start();
    voice.oscillator.stop(context.currentTime + duration);
  }
  function sing(p: string, duration = 0.42) {
    singing = degree(p);
    sound(scales.C[Number(p) - 1].midi, duration);
  }
  async function play(notes = round.melody, home = round.answers, unfinished = false) {
    // Keep the student's ending in the draggable column during playback and retries.
    line = drag ? round.melody : notes;
    for (let i = 0; i < notes.length; i++) {
      const last = i === notes.length - 1;
      active = i;
      if (home) {
        for (const midi of accompaniment(home, i, notes.length + Number(unfinished), game && index >= 9)) {
          sound(midi, last ? 0.83 : 0.68, true);
        }
      }
      sing(notes[i], last ? 0.82 : 0.39);
      await wait(last ? 880 : 425);
    }
    active = -1;
    singing = '';
    await wait(240);
  }

  async function begin() {
    mode = 'listen';
    index = 0;
    explored.clear();
    ring = line = target = '';
    if (id === 'hear-home') {
      await say('Remember our seven notes?');
      await play('1234567', '');
      await say('Let’s make a little tune!');
      await play(round.melody, '1', true);
      await say('Hmm… Does that sound finished?');
      mode = 'ask';
    } else if (id === 'tonal-center') {
      line = '1354321';
      ring = '1';
      await say('That home pitch is called the tonal center.');
      await say('Listen to where this tune begins.');
      await play();
      await say('We started on E, but we still came home to C!');
      mode = 'explore';
      await say('Play two different notes, then come back home to C.');
    } else if (moving) {
      await say('Does C always have to be home?');
      ring = '1';
      await play();
      ring = '';
      await say('Keep those same seven notes. Listen again.');
      await play(rounds[1].melody, '6');
      ring = '6';
      await say('Now A sounds like home!');
      mode = 'compare';
      await say('Tap C and A to compare the two tunes.');
    } else {
      await say(drag ? 'Our last note needs help finding home!' : 'Listen to each tune. Sing home, then tap its note.');
      if (drag) {
        line = round.melody;
        target = '3';
        await say('Watch me move the last note.');
        for (const p of '321') { target = p; sing(p); await wait(470); }
        singing = '';
        ring = '1';
        await wait(650);
        ring = '';
        await say('Your turn! Drag the last note, or tap a spot.');
      }
      await question();
    }
  }
  async function question() {
    ring = '';
    target = drag ? choices.at(-1)! : '';
    mode = drag ? 'move' : 'guess';
    speech = drag ? 'Move the last note home.' : 'Which note sounds like home?';
    await play(round.melody, round.answers, drag);
  }
  async function finishOpening() {
    mode = 'listen';
    await say('Listen when I add one more note.');
    await play(round.melody + '1');
    ring = '1';
    await say('Ah! That sounds like coming home!');
    onComplete?.();
  }
  async function select(p: string) {
    if (mode === 'compare') {
      explored.add(p);
      ring = p;
      await play(rounds[p === '1' ? 0 : 1].melody, p);
      if (explored.size === 2) {
        await say('Same seven pitches. Two different homes!');
        onComplete?.();
      } else speech = p === '1' ? 'Now try A.' : 'Now try C.';
      return;
    }
    if (mode === 'move') {
      target = p;
      await play(round.melody + p);
    } else {
      sing(p);
      await wait(500);
      singing = '';
    }
    if (mode === 'explore') {
      if (p !== '1') explored.add(p);
      if (explored.size >= 2 && p === '1') {
        await say('There’s home again!');
        onComplete?.();
      } else if (explored.size >= 2) speech = 'Now find C.';
      return;
    }
    if (p !== round.answers) {
      speech = 'Try singing home. Listen again if you like.';
      return;
    }
    ring = p;
    speech = 'Home!';
    if (game) {
      for (const midi of accompaniment(p, 0, 1, false)) sound(midi, 0.8, true);
      sing(p, 0.7);
      await wait(810);
      singing = '';
    }
    else await say('You found home!');
    if (index === rounds.length - 1) {
      if (game) await say('You found the tonal center! Next, let’s give our notes numbers.');
      onComplete?.();
    } else {
      index++;
      await question();
    }
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== pointer || busy) return;
    const bounds = board.getBoundingClientRect();
    const p = nearestChoice(choices, (event.clientY - bounds.top) / bounds.height);
    if (p !== target) { target = p; silence(); sing(p, 0.24); }
  }
  function readyToTeach() {
    ready = true;
    if (hasRunningAudio?.() && isPlaying) void run(begin);
  }
</script>

{#snippet face(p: string, sounding: boolean)}
  <span class="orb" class:ring={ring === p} data-mlt-sounding={sounding}>
    <Lesson11NoteFace roomy />
  </span>
{/snippet}

<div class="home-scene">
  <div class="teacher">
    <LessonAvatarDock character="grammy" inlineSpeech speechText={speech} paused={!isPlaying}
      pointingAtGrid={!!ring || active >= 0} underlinedWords={['tonal center']} on:ready={readyToTeach} />
  </div>
  <div class="music">
    <div class="heading">
      <strong>{section.code} · {activity.label}</strong>
      {#if game || drag}
        <progress aria-label="Tunes completed" value={index + Number(!!ring)} max={rounds.length}></progress>
        <span>{index + 1} / {rounds.length}</span>
      {/if}
    </div>
    <div class="board" bind:this={board} bind:clientWidth={width} bind:clientHeight={height}>
      {#if width && height}
        <PitchGrid mode="singing" {fullRowData} {viewport} cellWidth={height / 14} cellHeight={height / 7}
          singingConfig={{ pitchHistory: [], continuousRedraw: false }} {...lessonGridAppearance}
          showLegendLabels={false} showLeftLegend={false} showRightLegend={false} showColumnGrid={false} />
      {/if}
      {#if bank}
        {#each [...(game ? choices : '1234567')] as p}
          <button class="pitch" style:top={pitchY(p) * 100 + '%'} style:left={Number(p) % 2 ? '43%' : '57%'}
            disabled={busy || mode === 'start' || (moving && !'16'.includes(p))}
            onclick={() => run(() => select(p))}>
            {@render face(p, singing === p && !(game && index >= 9 && active >= 0))}<span>{name(p)}</span>
          </button>
        {/each}
      {:else}
        {#each [...line] as p, i}
          <div class="pitch" style:top={pitchY(p) * 100 + '%'}
            style:left={(i + 0.5) * (drag || mode === 'ask' ? 83 : 100) / line.length + '%'}>
            {@render face(p, i === active)}<span>{name(p)}</span>
          </div>
        {/each}
        {#if mode === 'ask'}<span class="missing">?</span>{/if}
        {#if drag && target}
          {#each [...choices] as p}
            <button class="slot" style:top={pitchY(p) * 100 + '%'} disabled={busy}
              aria-label={'End on ' + name(p)} onclick={() => run(() => select(p))}>{name(p)}</button>
          {/each}
          <button class="handle" style:top={pitchY(target) * 100 + '%'} disabled={busy}
            aria-label={'Move final note, currently ' + name(target)}
            onpointerdown={e => { pointer = e.pointerId; e.currentTarget.setPointerCapture(pointer); }}
            onpointermove={move}
            onpointercancel={() => { pointer = null; singing = ''; }}
            onpointerup={e => {
              if (pointer !== e.pointerId) return;
              const bounds = board.getBoundingClientRect();
              if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) {
                pointer = null;
                singing = '';
                return;
              }
              move(e);
              pointer = null;
              singing = '';
              void run(() => select(target));
            }}
            onclick={e => { if (e.detail === 0) void run(() => select(target)); }}>
            {@render face(target, !!singing && (active < 0 || active === line.length))}
          </button>
        {/if}
      {/if}
    </div>
    <div class="actions">
      {#if mode === 'start'}
        <button disabled={!ready || busy} onclick={() => run(begin)}>Start with Grammy</button>
      {:else if mode === 'ask'}
        {#each ['Yes', 'No'] as answer}
          <button disabled={busy} onclick={() => run(finishOpening)}>{answer}</button>
        {/each}
      {/if}
      {#if ['ask','guess','move'].includes(mode)}
        <button disabled={busy || pointer !== null} onclick={() => run(() => play(round.melody, round.answers, drag || mode === 'ask'))}>Listen again</button>
      {/if}
    </div>
  </div>
</div>

<style>
  .home-scene { display:grid; grid-template-columns:minmax(14rem,18rem) minmax(0,1fr); align-items:center; gap:1rem; }
  .teacher { display:grid; justify-items:center; }
  .music { min-width:0; }
  .heading,.actions { display:flex; align-items:center; gap:.8rem; min-height:3.25rem; flex-wrap:wrap; }
  .heading strong { margin-right:auto; }
  progress { width:24%; accent-color:#157763; }
  .board { position:relative; isolation:isolate; height:clamp(24rem,60svh,39rem); border-radius:1.25rem; overflow:hidden;
    background:#fffcf6; box-shadow:var(--amt-shadow); container-type:inline-size; }
  button { font:inherit; color:inherit; cursor:pointer; border:none; background:none; padding:0; }
  button:disabled { cursor:default; }
  .pitch,.handle,.slot,.missing { position:absolute; translate:-50% -50%; display:flex; align-items:center; font-weight:bold; color:#453229; }
  .pitch { gap:.35rem; }
  .orb { display:block; position:relative; width:clamp(1.65rem,6cqw,2.85rem); aspect-ratio:1; border-radius:50%;
    background:#78d6c8; border:2px solid #23474d; box-sizing:border-box; }
  .orb :global(svg) { position:absolute; inset:10%; width:80%; height:80%; }
  .orb[data-mlt-sounding=true],button:enabled:hover .orb { background:#ffcd5e; }
  .ring { outline:3px solid #bf5819; outline-offset:3px; }
  .handle { left:88%; touch-action:none; cursor:grab; }
  .slot { left:96%; width:7%; height:7%; justify-content:center; border-radius:50%; background:#f7e9c9; }
  .missing { left:91%; top:50%; font-size:2rem; }
  .actions { justify-content:center; margin-top:.6rem; }
  .actions button { padding:.65rem 1.15rem; border-radius:2rem; background:#225961; color:white; font-weight:bold; }
  .actions button:disabled { opacity:.55; }
  @media (prefers-reduced-motion:no-preference) {
    .handle { transition:top .13s ease; }
    .orb { transition:background .12s; }
  }
  @media(max-width:850px) {
    .home-scene { grid-template-columns:1fr; gap:0; }
    .teacher :global(.lesson-avatar-dock) { display:flex; align-items:center; width:100%; max-width:32rem; }
    .teacher :global(.lesson-avatar-bubbles) { position:relative; bottom:auto; margin:0; flex:1; }
    .teacher :global(.lesson-avatar-stage) { min-height:0; width:8rem; flex:none; }
    .board { height:clamp(22rem,50svh,32rem); }
  }
  @container (max-width:480px) {
    div.pitch > span:last-child { display:none; }
    button.pitch { gap:.1rem; }
    .handle { left:86%; }
  }
</style>

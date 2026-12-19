<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { createLessonAudioOutput, createLessonPianoVoice, lessonGridAppearance } from '@mlt/lesson-kit';
  import { fullRowData } from '@mlt/pitch-data';
  import { PitchGrid } from '@mlt/ui-components/canvas';
  import type { LessonSectionProps } from './lessonScene';
  import { activities, degree, scales, tonalLessons } from './tonalLessons';

  let { section, isPlaying, volume, ensureAudioContext, onComplete }: LessonSectionProps = $props();
  // PitchLessonScene remounts this component for every section and restart.
  const activity = untrack(() => activities.get(section.id)!);
  const { mode, rounds } = activity;
  const translating = mode === 'translate';
  const placing = mode === 'home' || mode === 'resolve' || mode === 'place';
  let index = $state(0);
  let placed = $state('1');
  let pick = $state('');
  let solved = $state(false);
  const comparing = activity.id === 'same-melody';
  let heardOriginal = $state(false);
  let heard = $state(false);
  let feedback = $state('');
  let active = $state(-1);
  let source = $state(false);
  let busy = $state(false);
  const round = $derived(rounds[index]);
  const scale = $derived(scales[round.scale ?? 'C']);
  const home = $derived(round.home ?? '1');
  const options = $derived(round.choices ?? (mode === 'rest' ? '12' : mode === 'resolve' ? '12345678' : '1234567'));
  const pattern = $derived(translating && !source ? placed : round.melody + (placing ? pick : ''));
  const displayed = $derived(source ? scales.C : scale);
  const showDegrees = $derived(mode === 'resolve' || mode === 'center' || translating || (mode === 'rest' && (solved || activity.id !== 'rest-continue')));
  const reveal = $derived(solved || mode === 'resolve');
  const last = $derived(index === rounds.length - 1);
  const finalSection = tonalLessons.some(lesson => lesson.sections.at(-1) === activity);
  let width = $state(0);
  let height = $state(0);
  const viewport = $derived({
    startRow: fullRowData.findIndex(row => row.midi === displayed[7].midi),
    endRow: fullRowData.findIndex(row => row.midi === displayed[0].midi),
    zoomLevel: 1, containerWidth: width, containerHeight: height,
  });

  const output = createLessonAudioOutput();
  const voices = new Set<ReturnType<typeof createLessonPianoVoice>>();
  let generation = 0;
  let frame = 0;
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    for (const voice of voices) {
      voice.oscillator.stop();
      voice.gain.disconnect();
    }
    voices.clear();
    active = -1;
    source = false;
    busy = false;
  }
  onDestroy(stop);
  $effect(() => output.setVolume(volume));
  $effect(() => { if (!isPlaying) stop(); });

  async function play(notes: string, original = false, unlock = false) {
    stop();
    const token = generation;
    busy = true;
    const audio = await ensureAudioContext().catch(() => null);
    if (token !== generation) return;
    if (!audio) {
      busy = false;
      feedback = 'Audio unavailable. Try Play again.';
      return;
    }
    const context = audio;
    const beat = 0.42;
    const start = context.currentTime + 0.04;
    const pitches = original ? scales.C : scale;
    function tone(midi: number, offset: number, duration: number) {
      const when = start + offset;
      const voice = createLessonPianoVoice(context, 440 * 2 ** ((midi - 69) / 12), when, duration);
      output.connect(voice.gain, context, volume);
      voices.add(voice);
      voice.oscillator.onended = () => { voice.gain.disconnect(); voices.delete(voice); };
      voice.oscillator.start(when);
      voice.oscillator.stop(when + duration);
    }
    const bass = pitches[Number(home) - 1].midi - 12;
    const lead = notes.length > 1 ? beat : 0;
    if (lead) tone(bass, 0, lead + notes.length * beat);
    [...notes].forEach((position, i) => tone(pitches[Number(position) - 1].midi, lead + i * beat, i === notes.length - 1 ? 0.8 : beat));
    source = original;
    function tick() {
      if (token !== generation) return;
      const elapsed = context.currentTime - start - lead;
      active = notes.length === 1 ? -1 : Math.min(notes.length - 1, Math.floor(elapsed / beat));
      if (elapsed < (notes.length - 1) * beat + 0.8) frame = requestAnimationFrame(tick);
      else {
        if (original) heardOriginal = true;
        if (unlock) heard = true;
        stop();
      }
    }
    tick();
  }

  function choose(position: string) {
    feedback = '';
    if (translating) {
      if (position !== round.melody[placed.length]) {
        feedback = 'Count from F as 1. Look for degree ' + round.melody[placed.length] + '.';
        void play(position);
        return;
      }
      placed += position;
      solved = placed === round.melody;
      void play(solved ? placed : position);
    } else if (placing) {
      pick = position;
      void play(round.melody + pick);
      return;
    } else {
      pick = position;
      check();
    }
  }

  function check() {
    solved = round.answers.includes(pick);
    if (!solved) {
      feedback = mode === 'home' || mode === 'center' ? 'Listen again for the low pitch. Try matching it above.'
        : mode === 'degree' || mode === 'place' ? 'Count up from ' + (round.scale ?? 'C') + ' as 1. Start again at 1 after 7.'
        : 'Try again. In these tunes 1, 3 and 5 are stable. A neighbour is just one scale step away.';
    }
  }
  function advance() {
    stop();
    if (last) { onComplete?.(); return; }
    index++;
    pick = feedback = '';
    solved = heard = heardOriginal = false;
    placed = '1';
  }
  function label(position: string) {
    if (mode === 'rest') return position === '1' ? 'Rest' : 'Continue';
    if (mode === 'degree' || mode === 'center') return position;
    const name = scale[Number(position) - 1].label;
    return mode === 'resolve' ? name + ' · ' + degree(position) : name.slice(0, -1);
  }
</script>

<section class="studio">
  <header>
    <small>{section.code} {rounds.length > 1 ? ' · Round ' + (index + 1) + ' of ' + rounds.length : ''}</small>
    <h2>{activity.label}</h2>
    <p>{activity.description}</p>
  </header>
  <div class="controls">
    {#if translating || comparing}
      <button onclick={() => play(round.melody, true, translating)}>Play in C</button>
    {/if}
    <button class="primary" disabled={comparing && !heardOriginal} onclick={() => play(translating ? placed : round.melody + (placing ? pick : ''), false, !translating)}>
      {round.scale === 'F' ? 'Play in F' : pick && placing ? 'Play my ending' : 'Play melody'}
    </button>
    {#if busy}<button onclick={stop}>Stop</button>{/if}
  </div>
  <div class="grid" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width && height}
      <PitchGrid mode="singing" {fullRowData} {viewport} cellWidth={height / 14} cellHeight={height / 7}
        singingConfig={{ pitchHistory: [], continuousRedraw: false }} {...lessonGridAppearance}
        showLegendLabels={false} showLeftLegend={false} showRightLegend={false} showColumnGrid={false}
        horizontalGridTonicPitchClass={displayed[0].midi % 12} />
    {/if}
    {#each [...pattern] as position, i}
      {@const note = displayed[Number(position) - 1]}
      {@const d = degree(position)}
      <span class="note" class:active={i === active}
        class:home={reveal && d === home} class:stable={mode === 'resolve' && '135'.includes(d)}
        style:left={((i + 0.5) * 100 / (round.melody.length + Number(placing))) + '%'}
        style:top={((displayed[7].midi - note.midi + 1) * 100 / 14) + '%'}>
        {showDegrees ? d : note.label.slice(0, -1)}
      </span>
    {/each}
    {#if placing && !pick}
      <span class="missing" style:width={100 / (pattern.length + 1) + '%'}>?</span>
    {/if}
  </div>
  {#if translating}
    <div class="controls" aria-label="Target scale degrees">
      {#each [...round.melody] as digit, i}
        <b class:next={i === placed.length}>{digit}</b>
      {/each}
    </div>
  {/if}
  <strong>{round.prompt}</strong>
  <div class="controls">
    {#each [...options] as position}
      <button disabled={!heard || solved || source} class:selected={pick === position}
        onclick={() => choose(position)}>{label(position)}</button>
    {/each}
  </div>
  <p role="status">
    {#if feedback}{feedback}
    {:else if solved}
      {#if mode === 'home' || mode === 'center'}
        {scale[Number(home) - 1].label.slice(0,-1)} is home.{mode === 'center' ? ' Circle degree ' + home + '.' : ''}
      {:else if mode === 'rest'}
        {round.answers.length === 2 ? 'Listen again and compare.' : 'Yes.'}
        Degree {degree(round.melody.slice(-1))} {'135'.includes(degree(round.melody.slice(-1))) ? 'offers a resting place.' : 'often leads onward.'}
      {:else if translating}Same degrees, new pitches. Compare both versions.
      {:else if mode === 'resolve'}{degree(round.melody.slice(-1))} → {degree(pick)} · {'135'.includes(degree(pick)) ? 'A stable ending.' : 'The tune still wants to move.'}
      {:else}Yes. {scale[Number(pick) - 1].label.slice(0,-1)} is degree {pick}.{/if}
    {:else if !heard}{busy ? 'Listen…' : translating || (comparing && !heardOriginal) ? 'Play in C to begin.' : 'Play the melody to begin.'}
    {:else if placing && pick}Try another pitch or check your ending.{/if}
  </p>
  {#if solved}
    <button class="primary" onclick={advance}>{!last ? 'Next tune' : finalSection ? 'Finish lesson' : 'Continue'}</button>
  {:else if placing}
    <button class="primary" disabled={!pick} onclick={check}>Check answer</button>
  {/if}
</section>

<style>
  .studio { text-align:center; color:#193853; background:white; border-radius:1rem; padding:clamp(.65rem,2vw,1.5rem); }
  h2, p { margin:.35rem auto; max-width:66ch; line-height:1.4; }
  small { color:#226667; font-weight:700; }
  .controls { display:flex; flex-wrap:wrap; justify-content:center; gap:.45rem; margin:.75rem auto; }
  button { font:inherit; font-weight:700; color:#193853; background:#eef5fa; border:2px solid #c4d9e6; min-width:2.75rem; min-height:2.75rem; padding:.4rem .75rem; border-radius:.7rem; cursor:pointer; }
  button:disabled { opacity:.6; cursor:default; }
  button:not(:disabled):hover, .selected, .next { background:#ffe3a2; border-color:#bb7800; }
  .primary { background:#16576a; color:white; border-color:#16576a; }
  .primary:not(:disabled):hover { background:#123b52; }
  .grid { position:relative; height:clamp(14rem,32svh,22rem); max-width:56rem; margin:1rem auto; isolation:isolate; }
  .note, .missing { position:absolute; display:grid; place-items:center; font-weight:800; z-index:1; }
  .note { translate:-50% -50%; width:clamp(1.7rem,6vw,2.5rem); aspect-ratio:1; background:#234766; color:white; border-radius:50%; }
  .stable { background:#086758; }
  .active { background:#ffce66; color:#153850; }
  .home { outline:3px solid #b86309; outline-offset:2px; }
  .missing { inset:0 0 0 auto; background:#ffedbacc; font-size:1.6rem; }
  b { padding:.35rem .6rem; border-radius:.4rem; }
  p[role=status] { min-height:1.5em; }
</style>

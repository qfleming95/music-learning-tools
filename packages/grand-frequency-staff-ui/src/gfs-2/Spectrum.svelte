<script lang="ts">
  import { midiToFrequency } from '@mlt/pitch-utils';
  import { bandState, clamp, db, DURATION, FRAMES, MAX_NOTE, MIN_NOTE, type Track, type voices } from './harmonics';
  import type { Axis } from './axis';

  interface Props {
    voice: typeof voices[number];
    axis: Axis;
    fundamental: number;
    track: Track;
    harmonic: number;
    limit: number;
    playable: boolean;
    expanded: boolean;
    ranges: boolean;
    live: boolean;
    onInspect: (n: number, time?: number) => void;
    onPitch: (midi: number) => void;
  }

  let { voice, axis, fundamental, track, harmonic, limit, playable, expanded, ranges, live,
    onInspect, onPitch }: Props = $props();

  const top = $derived(axis.y(midiToFrequency(voice.maxMidi)));
  const end = $derived(axis.y(midiToFrequency(voice.minMidi)));
  const energy = (value: number) => clamp(1 + db(value) / 48, 0, 1);
  const shapes = $derived(voice.bands.map(({ levels }) => {
    const points = Array.from(levels, (v, k) => ({
      x: k, radius: .42 + 4.5 * energy(v) ** 1.5, opacity: energy(v),
    })).filter(p => p.x % 2 === 0);
    const upper = points.map(p => p.x + ',' + (6 - p.radius).toFixed(2));
    const lower = points.map(p => p.x + ',' + (6 + p.radius).toFixed(2)).reverse();
    return { path: 'M' + upper.concat(lower).join(' ') + 'Z', points: points.filter(p => p.x % 4 === 0) };
  }));

  function choose(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    if (!event.detail) return;
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    if (y >= axis.y(midiToFrequency(MAX_NOTE + .5)) && y <= axis.y(midiToFrequency(MIN_NOTE - .5))) {
      onPitch(axis.midiAt(y));
    }
  }

  function inspect(event: MouseEvent & { currentTarget: HTMLButtonElement }, n: number) {
    const rect = event.currentTarget.getBoundingClientRect();
    onInspect(n, event.detail ? clamp((event.clientX - rect.left) / rect.width, 0, 1) * DURATION : undefined);
  }
</script>

<div class="lane" class:live class:expanded class:unavailable={!playable && expanded} style:--voice={voice.color}>
  <button type="button" class="surface" tabindex="-1" aria-label={'Select pitch in ' + voice.name} onclick={choose}></button>
  {#if ranges || !expanded}
    <div class="range" style:top={top + 'px'} style:height={end - top + 'px'}></div>
  {/if}
  {#if expanded && playable}
    {#each voice.bands.slice(0, limit) as band, j}
      {@const n = band.number}
      {@const state = bandState(track, n, limit)}
      {@const id = voice.id + '-harmonic-' + n}
      {@const y = axis.y(fundamental * n)}
      <button type="button" class="band" class:cut={state === 'muted'} class:excluded={state === 'excluded'}
        class:solo={state === 'isolated'} class:chosen={n === harmonic}
        style:top={y + 'px'} style:height={clamp(y - axis.y(fundamental * (n + 1)), 3, 31) + 'px'}
        aria-pressed={harmonic === n} aria-label={voice.name + ', harmonic ' + n + ', ' + state}
        onclick={event => inspect(event, n)}>
        {#if band.peak > 0}
          <svg preserveAspectRatio="none" viewBox={'0 0 ' + FRAMES + ' 12'} aria-hidden="true">
            <defs>
              <linearGradient {id}>
                {#each shapes[j].points as p}
                  <stop offset={p.x / FRAMES} stop-color="currentColor" stop-opacity={p.opacity} />
                {/each}
              </linearGradient>
            </defs>
            <path d={shapes[j].path} fill={'url(#' + id + ')'} />
          </svg>
        {/if}
        {#if state === 'isolated' || state === 'muted'}
          <span>{state === 'isolated' ? 'Only ' : '× '}H{n}</span>
        {/if}
      </button>
    {/each}
    <div class="cursor" aria-hidden="true">
      <i style:top={axis.y(fundamental * harmonic) + 'px'}></i>
    </div>
  {:else if expanded}
    <span class="unplayable" style:top={axis.y(fundamental) + 'px'}>Out of range</span>
  {/if}
</div>

<style>
  .lane {
    position: relative;
    min-width: 0;
    height: 100%;
    border-inline-start: 1px solid #2a3845;
    background: #101d2a55;
    color: var(--voice);
    isolation: isolate;
  }
  .lane.live { background: color-mix(in srgb, var(--voice) 7%, transparent); }
  .lane.unavailable { background: repeating-linear-gradient(-45deg, transparent 0 10px, #8ca8c311 10px 11px); }
  .surface, .band {
    display: block;
    position: absolute;
    width: 100%;
    border: 0;
    border-radius: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    cursor: crosshair;
  }
  .surface { inset: 0; height: 100%; }
  .range {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: 19px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--voice) 45%, #14222e);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--voice) 78%, transparent);
    pointer-events: none;
  }
  .expanded .range {
    left: 0;
    width: 100%;
    transform: none;
    border-radius: 0;
    box-shadow: inset 3px 0 color-mix(in srgb, var(--voice) 64%, transparent);
    background: color-mix(in srgb, var(--voice) 4%, transparent);
  }
  .band { transform: translateY(-50%); }
  .band:hover, .band:focus-visible { background: #ebf6ff10; z-index: 2; }
  .band svg { display: block; width: 100%; height: min(100%, 16px); pointer-events: none; }
  .chosen, .solo { color: var(--gold); z-index: 1; }
  .chosen svg { filter: drop-shadow(0 0 5px #ffbf5655); }
  .cut svg, .excluded svg { opacity: .13; color: #b2c5d9; filter: none; }
  .band span, .unplayable {
    background: #14202d;
    color: #d1dcea;
    line-height: 1.2;
    padding: 1px 6px;
    font-size: 11px;
    font-weight: 600;
    border-radius: 4px;
    position: absolute;
    top: 50%;
    right: 4px;
    transform: translateY(-50%);
    pointer-events: none;
  }
  .solo span { color: var(--gold); }
  .unplayable { right: 50%; transform: translate(50%, -50%); font-size: 13px; white-space: nowrap; }
  .cursor {
    position: absolute;
    top: 0; bottom: 0;
    left: clamp(1px, var(--time), 100% - 2px);
    background: #bbcbdf48;
    width: 1px;
    pointer-events: none;
    z-index: 2;
  }
  .live .cursor { width: 2px; background: #f4f8ffc9; }
  .cursor i {
    display: block; position: absolute;
    width: 10px; height: 10px;
    transform: translate(-45%, -50%);
    background: #101923;
    border: 2px solid var(--gold);
    border-radius: 50%;
  }
</style>

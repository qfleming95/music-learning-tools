<script lang="ts">
  import { PITCH_CLASS_COLORS } from '@mlt/pitch-data';
  import { midiToFrequency } from '@mlt/pitch-utils';
  import { noteName, hz } from './harmonics';
  import type { Axis, Scale } from './axis';

  let { axis, scale, midi, piano, onPitch }: {
    axis: Axis; scale: Scale; midi: number; piano: boolean; onPitch: (n: number) => void;
  } = $props();
  const selectedY = $derived(axis.y(midiToFrequency(midi)));
  const black = new Set([1, 3, 6, 8, 10]);
  let hover = $state<number | null>(null);
</script>

<div class="ruler" class:piano class:spn={scale === 'pitch' || scale === 'tempo'}>
  {#each axis.labels as f}
    {#if Math.abs(selectedY - axis.y(f)) > 16}
      <span class="frequency" style:top={axis.y(f) + 'px'}>{f.toLocaleString('en-US')}</span>
    {/if}
  {/each}
  {#each axis.grid as row}
    {@const n = row.midi}
    {@const current = n === midi}
    {@const c = n % 12 === 0 && row.center - axis.y(2 * row.hz) >= 16}
    {@const enoughRoom = row.height >= 15 || (!axis.linear && (scale === 'pitch' || scale === 'tempo'))}
    <button type="button" class:current class:octave={c} class:odd={n % 2 === 1}
      style:top={row.start + 'px'} style:height={row.height + 'px'}
      style:--pitch={PITCH_CLASS_COLORS[n % 12]}
      aria-pressed={current} aria-label={noteName(n) + ', ' + hz(row.hz)}
      title={noteName(n) + '   ' + hz(row.hz)}
      onpointerenter={() => hover = n} onpointerleave={() => hover = null}
      onclick={() => onPitch(n)}>
      {#if current || n === hover || ((enoughRoom || c) && (!axis.linear || Math.abs(row.center - selectedY) > 16))}
        <b>{noteName(n)}</b>
      {/if}
      {#if current}<span class="value">{row.hz.toFixed(1)}</span>{/if}
      {#if piano}<i class:black={black.has(n % 12)}></i>{/if}
    </button>
  {/each}
</div>

<style>
  .ruler {
    position: sticky;
    left: 0;
    grid-column: 1;
    height: 100%;
    z-index: 3;
    background: #101b27;
    border-right: 1px solid #354252;
    font-variant-numeric: tabular-nums;
  }
  .frequency, .value {
    position: absolute;
    right: 8px;
    transform: translateY(-50%);
    font-size: 11px;
    color: #a3b7cb;
    pointer-events: none;
  }
  .piano .frequency, .piano .value { right: 37px; }
  button {
    position: absolute;
    inset-inline: 0;
    width: 100%;
    font: inherit;
    border: 0;
    padding: 0;
    border-radius: 0;
    color: var(--pitch);
    background: transparent;
    cursor: pointer;
  }
  b, .value, i { position: absolute; top: 50%; transform: translateY(-50%); }
  b { left: 8px; font-size: 12px; font-weight: 600; pointer-events: none; }
  .spn .odd b { left: 40px; }
  .octave { box-shadow: inset 0 1px #27384c; }
  button:hover { background: #4a627655; z-index: 2; }
  button:hover b { background: #192d40; }
  button:focus-visible { z-index: 4; }
  button.current { background: var(--gold); color: #242016; }
  .current b, .current .value {
    color: #171a21;
    font-weight: 750;
    z-index: 1;
    line-height: 17px;
    background: var(--gold);
    border-radius: 3px;
    padding-inline: 3px;
  }
  i { right: 0; width: 26px; height: 100%; background: #cfdfed; border-bottom: 1px solid #45576a; }
  i.black { background: linear-gradient(90deg, #111c28 68%, #bbcedf 68%); }
  button.current i, button:hover i { background: var(--gold); }
  @media(max-width: 640px) {
    .ruler.piano .frequency, .ruler.piano .value { right: 20px; }
    .frequency, .value { font-size: 10px; }
    i { width: 16px; }
    b { left: 2px; font-size: 11px; }
    .spn .odd b { left: 26px; }
  }
</style>

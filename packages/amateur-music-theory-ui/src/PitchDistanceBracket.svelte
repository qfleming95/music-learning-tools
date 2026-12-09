<script lang="ts">
  let { top, height, left, side = 'left', topArmLength = '1rem', bottomArmLength = '1rem', label, labelScale = 1 }: {
    top: number;
    height: number;
    left: string;
    side?: 'left' | 'right';
    topArmLength?: string;
    bottomArmLength?: string;
    label?: string;
    labelScale?: number;
  } = $props();
</script>

{#if height > 0}
  <span class="pitch-distance-bracket" class:on-right={side === 'right'}
    style:top={`${top}%`} style:height={`${height}%`}
    style:left={side === 'right' ? `calc(${left} + 1.1rem)` : left}
    style:--top-arm={topArmLength} style:--bottom-arm={bottomArmLength}>
    <svg viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M20 0 C 7 0 10 17 10 25 S 10 46 0 50 C 10 54 10 67 10 75 S 7 100 20 100"
        vector-effect="non-scaling-stroke" />
    </svg>
    {#if label}
      <span class="distance-label" class:word-label={!label.startsWith('+')}
        style:--label-scale={labelScale}>{label}</span>
    {/if}
  </span>
{/if}

<style>
  .pitch-distance-bracket {
    --curl-depth: min(8px, calc(var(--lesson-note-size, 2rem) * 0.15));
    --bracket-stroke: 4px;
    position: absolute;
    pointer-events: none;
    color: #5b4a84;
  }
  svg {
    position: absolute;
    top: 0;
    left: calc(-1 * var(--curl-depth));
    width: calc(2 * var(--curl-depth));
    height: 100%;
    overflow: visible;
    fill: none;
    stroke: currentColor;
    stroke-width: var(--bracket-stroke);
    stroke-linejoin: round;
  }
  .on-right svg { transform: scaleX(-1); }
  .pitch-distance-bracket::before,
  .pitch-distance-bracket::after {
    content: '';
    position: absolute;
    left: var(--curl-depth);
    border-top: var(--bracket-stroke) solid currentColor;
    transform: translateY(-50%);
  }
  .pitch-distance-bracket::before { top: 0; width: max(0px, calc(var(--top-arm) - var(--curl-depth))); }
  .pitch-distance-bracket::after { top: 100%; width: max(0px, calc(var(--bottom-arm) - var(--curl-depth))); }
  .on-right::before,
  .on-right::after { left: auto; right: var(--curl-depth); }

  .distance-label {
    position: absolute;
    top: 50%;
    right: calc(var(--curl-depth) + 0.25rem);
    transform: translateY(-50%);
    --label-size: min(38px, calc(var(--lesson-note-size, 2rem) * 0.9));
    font-size: calc(var(--label-size) * var(--label-scale));
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
  }
  .distance-label.word-label { --label-size: min(19px, calc(var(--lesson-note-size, 2rem) * 0.45)); }
  .on-right .distance-label { right: auto; left: calc(var(--curl-depth) + 0.25rem); }
</style>

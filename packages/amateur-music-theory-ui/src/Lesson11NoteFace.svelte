<script lang="ts">
  let { mini = false, roomy = false }: { mini?: boolean; roomy?: boolean } = $props();
</script>

<svg class="note-face" class:mini class:roomy x="12%" y="12%" width="76%" height="76%"
  viewBox={mini ? '1 0 14 18' : '0 0 20 18'} aria-hidden="true" focusable="false">
  <g transform={mini ? 'translate(2 0) scale(.6 1)' : undefined} fill="#302838">
    <g class="eyes">
      {#each [5.9, 14.1] as x}
        <ellipse cx={x} cy="6.4" rx="4" ry="4.4" fill="white" stroke="#302838" stroke-width=".95" />
        <g class="pupil">
          <ellipse cx={x + .6} cy="7" rx="1.95" ry="2.55" />
          {#if !mini}<circle cx={x + 1.2} cy="6" r=".7" fill="white" />{/if}
        </g>
      {/each}
    </g>
    <g class="smile">
      <polyline points="4.7,12.5 7.4,14.6 10.2,15.2 13.3,14.4 15.7,12"
        fill="none" stroke="#302838" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </g>
    <g class="sing">
      <ellipse cx="10" cy="13.7" rx="3.5" ry="4" />
      <ellipse cx="10.3" cy="15.6" rx="2.1" ry="1.1" fill="#ef948e" />
    </g>
  </g>
</svg>

<style>
  .note-face { pointer-events: none; }
  :global(:is(.mlt-lesson-note, .mlt-lesson-note-target)) > .note-face {
    position: absolute;
    inset: 12%;
    width: 76%;
    height: 76%;
  }
  :global(.mlt-lesson-note) > .note-face.roomy { inset: 7%; width: 86%; height: 86%; }
  :global(.mlt-lesson-note-target) > .note-face {
    inset: 50% auto auto 50%;
    width: calc(var(--pitch-overlay-note-size) * .76);
    height: calc(var(--pitch-overlay-note-size) * .76);
    transform: translate(-50%, -50%);
  }
  :global([data-mlt-sounding="true"]) > .note-face .pupil { transform: translate(-.5px, -1px); }
  .sing { display: none; }
  :global([data-mlt-sounding="true"]) > .note-face .smile { display: none; }
  :global([data-mlt-sounding="true"]) > .note-face .sing { display: inline; }
</style>

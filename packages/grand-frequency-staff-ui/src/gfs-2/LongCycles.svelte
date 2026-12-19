<script lang="ts">
  import { TEMPO_HEADER, type Axis } from './axis';

  let { axis }: { axis: Axis } = $props();

  const rates = $derived(axis.tempo
    ? [1200, 960, 720, 600, 480, 360, 300, 240, 180, 150, 120, 90, 60, 30, 1]
    : [1200, 720, 480, 360, 240, 180, 120, 90, 60, 40, 30, 20, 15, 10, 6, 4, 3, 2, 1]);
  const cycles = [
    ['1 minute', '60 seconds', 60],
    ['1 hour', '60 minutes', 60],
    ['1 day', '24 hours', 24],
    ['1 week', '7 days', 7],
    ['1 month', '28–31 days', 30],
    ['1 year', '12 months', 12],
    ['1 decade', '10 years', 10],
    ['A lifetime', '80 years in this example', 80],
  ] as const;

  function period(bpm: number) {
    if (bpm === 1) return '1 minute';
    if (bpm === 60) return '1 second';
    return bpm > 60 ? Math.round(60000 / bpm) + ' ms' : +(60 / bpm).toFixed(2) + ' seconds';
  }
</script>

<section class="cycles" aria-label="Rhythm, tempo and longer cycles">
  <div class="region" style:height={TEMPO_HEADER + 'px'}>
    <h2>Rhythm &amp; tempo</h2>
    <span>1 Hz = 60 BPM</span>
    <small>{axis.tempo ? 'Equal BPM steps' : 'Equal frequency ratios'}</small>
  </div>
  <div class="beats" style:height={axis.beatHeight + 44 + 'px'}>
    {#each rates as bpm}
      <div class="rate" style:top={axis.beatY(bpm) + 'px'} class:landmark={[1200,120,60,1].includes(bpm)}>
        <span>{+(bpm / 60).toFixed(4)} Hz</span>
        <strong>{bpm.toLocaleString('en-US')} BPM</strong>
        <div class="pulses" aria-hidden="true">
          {#each Array(Math.ceil(bpm / 15)) as _, i}
            <i style:left={i * 1500 / bpm + '%'}></i>
          {/each}
        </div>
        <span>{period(bpm)}</span>
      </div>
    {/each}
    <span class="window">4 seconds</span>
  </div>
  <div class="region long">
    <h2>Time between cycles</h2>
    <small>Each row has its own scale</small>
  </div>
  {#each cycles as [name, detail, marks]}
    <div class="cycle">
      <strong>{name}</strong>
      <span>{detail}</span>
      <div class="divisions" style:--units={marks} aria-hidden="true"></div>
    </div>
  {/each}
</section>

<style>
  .cycles {
    position: sticky;
    left: 0;
    width: min(100%, 100cqw);
    font-variant-numeric: tabular-nums;
    background: #101923;
    color: #b2c2d4;
    padding-bottom: 36px;
  }
  .region {
    display: flex;
    align-items: center;
    gap: 12px 24px;
    padding: 12px 4%;
    background: #272423;
    border-top: 1px solid #8e6334;
    border-bottom: 1px solid #44372a;
    color: #ffd19a;
    font-size: 14px;
  }
  h2 { margin: 0; font-size: 18px; }
  small { margin-left: auto; font-size: 13px; color: #d7c4b5; }
  .beats { position: relative; font-size: 14px; margin: 0 4%; }
  .rate {
    position: absolute;
    display: grid;
    align-items: center;
    grid-template-columns: 115px 118px 1fr 115px;
    width: 100%;
    height: 40px;
    border-bottom: 1px solid #233140;
  }
  .rate span:last-child { text-align: right; }
  .rate strong { color: #e5eafa; font-weight: 580; }
  .pulses { height: 15px; position: relative; border-right: 1px solid #55505a; }
  i { display: block; position: absolute; width: 3px; height: 100%; background: #b58758; border-radius: 3px; }
  .landmark strong { color: #ffd19a; }
  .landmark i { background: #ffbe72; }
  .window { position: absolute; bottom: 2px; left: 52%; font-size: 11px; }
  .long { background: #172d31; color: #94e6d2; border-color: #2c565a; min-height: 76px; }
  .long small { color: #a2c8ca; }
  .cycle {
    margin: 0 4%;
    min-height: 94px;
    display: grid;
    align-items: center;
    grid-template-columns: 140px 200px 1fr;
    border-bottom: 1px solid #233140;
  }
  .cycle strong { color: #e7f6fb; font-size: 18px; font-weight: 550; }
  .divisions {
    height: 22px;
    background: linear-gradient(90deg, #6ad3be 2px, #1d3b40 2px) left/ calc(100% / var(--units)) 100%;
    border-right: 2px solid #6ad3be;
  }
  @media (max-width: 690px) {
    .region { flex-wrap: wrap; justify-content: space-between; gap: 3px; font-size: 12px; }
    h2 { font-size: 15px; }
    small { margin-left: 0; flex-basis: 100%; }
    .rate { grid-template-columns: 28% 30% 1fr 36%; font-size: 12px; }
    .pulses, .window { display: none; }
    .rate span:last-child { grid-column: 4; }
    .cycle { grid-template-columns: 1fr auto; align-content: center; gap: 12px; font-size: 13px; }
    .cycle strong { font-size: 16px; }
    .divisions { grid-column: 1/-1; height: 13px; }
  }
</style>

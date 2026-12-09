<script lang="ts">
  import { startingHearts } from './intervalPracticeGame';

  let { hearts, score, question, total, phase, paused }: {
    hearts: number;
    score: number;
    question: number;
    total: number;
    phase?: string;
    paused: boolean;
  } = $props();

  const slots = Array.from({ length: startingHearts }, (_, index) => index);
</script>

<div class="game-hud" class:paused aria-label="Game progress" role="group">
  <span class="hearts" aria-hidden="true">
    {#each slots as slot}
      <span class="heart" class:lost={slot >= hearts}>
        <span class="whole">♥</span>
        {#if slot >= hearts}
          <span class="fragment left">♥</span>
          <span class="fragment right">♥</span>
        {/if}
      </span>
    {/each}
  </span>
  <span aria-hidden="true">{#if phase}<strong>{phase}</strong> · {/if}Question <strong>{question}/{total}</strong></span>
  <span aria-hidden="true">Score <strong class="score">{score.toLocaleString()}</strong></span>
  <span class="sr-only" role="status">{phase ? `${phase}. ` : ''}{hearts} {hearts === 1 ? 'heart' : 'hearts'} remaining. Question {question} of {total}. Score {score}.</span>
</div>

<style>
  .game-hud {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.35rem 0.9rem;
    box-sizing: border-box;
    padding: 0.4rem 0.7rem;
    border: 1px solid #d8cbe9;
    border-radius: 12px;
    background: #f3eefb;
    color: #342844;
    font-size: 0.9rem;
  }
  .hearts { display: flex; gap: 0.2rem; color: #b93756; }
  .heart { position: relative; display: inline-block; font-size: 1.3rem; line-height: 1; }
  .lost .whole { visibility: hidden; }
  .fragment { position: absolute; inset: 0; pointer-events: none; animation: heart-fall 550ms ease-in forwards; }
  .fragment.left {
    --fall-x: -0.65rem;
    --spin: -26deg;
    clip-path: polygon(0 0, 52% 0, 44% 34%, 56% 51%, 46% 69%, 52% 100%, 0 100%);
  }
  .fragment.right {
    --fall-x: 0.65rem;
    --spin: 26deg;
    clip-path: polygon(52% 0, 100% 0, 100% 100%, 52% 100%, 46% 69%, 56% 51%, 44% 34%);
  }
  .paused .fragment { animation-play-state: paused; }
  .score { font-variant-numeric: tabular-nums; }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @keyframes heart-fall {
    25% { translate: calc(var(--fall-x) * 0.2) 0; }
    to { translate: var(--fall-x) 2rem; rotate: var(--spin); opacity: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .fragment { display: none; }
  }
  :global(html[data-reduced-motion="true"]) .fragment { display: none; }
</style>

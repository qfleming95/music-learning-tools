<script lang="ts">
  import TheoryPortalHeader from './TheoryPortalHeader.svelte';
  import { shouldReduceMotion } from '@mlt/motion-preference';
  import { slide } from 'svelte/transition';

  let { id, title, groupTitle, theme, lessons = [] }: {
    id: string;
    title: string;
    groupTitle: string;
    theme: 'arranging' | 'rhythm' | 'timbre';
    lessons?: string[];
  } = $props();

  let expanded = $state(false);
  let transitionDuration = $state(200);

  function toggleFoundations() {
    transitionDuration = shouldReduceMotion() ? 0 : 200;
    expanded = !expanded;
  }
</script>

<div {id} class="amt-app portal-app starter-theory-app" data-theme={theme}>
  <TheoryPortalHeader {title} />

  <main class="planner" aria-label="Lesson planner">
    <article class="topic">
      <h2>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={`${id}-foundations`}
          onclick={toggleFoundations}
        >
          <span class="topic-mark" aria-hidden="true"></span>
          <span>{groupTitle}</span>
          <span class="chevron" aria-hidden="true"></span>
        </button>
      </h2>
      <div id={`${id}-foundations`} inert={!expanded}>
        {#if expanded}
          {#if lessons.length}
            <ol class="lessons" role="list" transition:slide={{ duration: transitionDuration }}>
              {#each lessons as lesson (lesson)}
                <li class="lesson"><small>Coming soon</small>{lesson}</li>
              {/each}
            </ol>
          {:else}
            <p class="empty" transition:slide={{ duration: transitionDuration }}>No lessons yet</p>
          {/if}
        {/if}
      </div>
    </article>
  </main>
</div>

<style>
  [data-theme='arranging'] {
    --topic-accent: #456f9b;
    --theme-tint: #cfdff3;
    --theme-ink: #25334a;
  }
  [data-theme='rhythm'] {
    --topic-accent: #387258;
    --theme-tint: #cce8d8;
    --theme-ink: #253c31;
  }
  [data-theme='timbre'] {
    --topic-accent: #72518c;
    --theme-tint: #e8daf2;
    --theme-ink: #3c2c4a;
  }

  .starter-theory-app {
    --amt-header-background: linear-gradient(145deg, #fcfdff, color-mix(in srgb, var(--theme-tint), white 50%));
    --amt-text: var(--theme-ink);
    --amt-shadow: 0 14px 36px #25294220;
    --topic-border: color-mix(in srgb, var(--topic-accent) 18%, var(--theme-tint));
    width: 100%;
    height: 100vh;
    height: 100dvh;
    padding: 0;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
    gap: 0.45rem;
    color: var(--theme-ink);
    background: radial-gradient(ellipse at 10% 0%, var(--theme-tint), transparent 58%),
      linear-gradient(155deg, #fbfcff, var(--theme-tint));
  }

  .planner {
    overflow: auto;
    padding: 0.75rem clamp(0.75rem, 2vw, 1.25rem);
  }

  .topic {
    width: min(100%, 22rem);
    border: 2px solid var(--topic-border);
    border-radius: 20px;
    background: #fcfdff;
    box-shadow: 0 6px 18px #364e7010;
  }

  .topic:has(button:is(:hover, [aria-expanded='true'])) { border-color: var(--topic-accent); }
  h2 { margin: 0; }

  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 1.05rem 1rem;
    border: 0;
    border-radius: 16px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 1.2rem;
    text-align: start;
    cursor: pointer;
  }

  .topic-mark {
    flex: 0 0 2.25rem;
    height: 1.55rem;
    background:
      radial-gradient(circle 3.5px at 17% 72%, var(--topic-accent) 98%, transparent),
      radial-gradient(circle 3.5px at 47% 44%, var(--topic-accent) 98%, transparent),
      radial-gradient(circle 3.5px at 77% 16%, var(--topic-accent) 98%, transparent),
      repeating-linear-gradient(to bottom, transparent 0 3px, var(--topic-border) 3px 4px, transparent 4px 7px);
  }

  .chevron {
    flex: 0 0 0.5rem;
    height: 0.5rem;
    margin-inline-start: auto;
    border: solid var(--topic-accent);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }
  [aria-expanded='true'] .chevron { transform: rotate(225deg); }

  .lessons {
    margin: 0;
    padding: 0 0.75rem 0.75rem;
    list-style: none;
  }

  .lesson {
    padding: 0.75rem;
    border: 1px solid var(--topic-border);
    border-radius: 12px;
    background: color-mix(in srgb, var(--theme-tint) 30%, white);
    font-weight: 700;
  }

  .lesson small {
    display: block;
    color: var(--topic-accent);
    font-weight: 600;
  }
  .empty {
    margin: 0;
    padding: 0 1rem 1rem;
    color: var(--topic-accent);
  }
</style>

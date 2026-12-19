<script lang="ts">
  import { tick } from 'svelte';
  import { shouldReduceMotion } from '@mlt/motion-preference';
  import type { Topic } from './outline';
  import { getLessonDefinition } from './lessons';
  import type { LessonProgressByCode } from './lessonProgress';
  import LessonPreview from './LessonPreview.svelte';

  let { topic, expanded, toggle, progressByCode, runTransition }: {
    topic: Topic;
    expanded: boolean;
    toggle: () => void;
    progressByCode: LessonProgressByCode;
    runTransition: (update: () => Promise<void>) => void;
  } = $props();

  let selected = $state<string>();
  let node: HTMLDivElement;
  const available = $derived(topic.children.filter(card => card.available));

  // Capture the settled layout before and after the disclosure changes.
  function animateLayout(update: () => void, reveal: () => HTMLElement | null) {
    async function applyLayout() {
      update();
      await tick();
      const target = reveal();
      const viewport = node.closest('.path-viewport');
      if (!target || !viewport) return;

      const bounds = target.getBoundingClientRect();
      const visibleTop = viewport.getBoundingClientRect().top;
      const visibleBottom = visibleTop + viewport.clientHeight;
      const alignTop = bounds.height > viewport.clientHeight &&
        (bounds.top < visibleTop || bounds.bottom > visibleBottom);
      target.scrollIntoView({
        behavior: 'instant',
        block: alignTop ? 'start' : 'nearest',
        inline: bounds.width > viewport.clientWidth ? 'start' : 'nearest',
      });
    }

    if (!document.startViewTransition || shouldReduceMotion() || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void applyLayout();
      return;
    }
    runTransition(applyLayout);
  }
</script>

<div class="node" bind:this={node} class:expanded data-topic={topic.id} style:view-transition-name={`amt-node-${topic.id}`}>
  <button class="topic" data-topic-heading type="button" aria-expanded={expanded} aria-controls={topic.id}
    style:view-transition-name={`amt-heading-${topic.id}`} disabled={!topic.children.length}
    onclick={() => animateLayout(toggle, () => expanded ? node : null)}>
    <svg viewBox="0 0 32 28" width="36" aria-hidden="true">
      <path d="M0 4H32 M0 12H32 M0 20H32" stroke="currentColor" opacity=".35" />
      {#each topic.notes as [x, y]}
        <circle cx={x} cy={y} r="3.7" fill="currentColor" />
      {/each}
    </svg>
    <span>
      {topic.title}
      <small>
        {#if !topic.children.length}
          No lessons yet
        {:else if !available.length}
          Coming soon
        {:else}
          {available.length} {available.length === 1 ? 'lesson' : 'lessons'}
        {/if}
      </small>
    </span>
    {#if topic.children.length}<span class="chevron" aria-hidden="true"></span>{/if}
  </button>

  <div id={topic.id} hidden={!expanded}>
    {#if expanded}
      <ol class="cards" role="list">
        {#each topic.children as card (card.code)}
          {@const active = selected === card.code}
          {@const game = card.code === '1.6'}
          {@const progress = progressByCode[card.code]}
          {@const lesson = active && getLessonDefinition(card.code)}
          <li class="card" class:active>
            <button type="button" disabled={!card.available}
              aria-expanded={card.available ? active : undefined}
              style:view-transition-name={`amt-card-${card.code.replaceAll('.', '-')}`}
              onclick={() => animateLayout(
                () => { selected = selected === card.code ? undefined : card.code; },
                () => selected === card.code ? node.querySelector<HTMLElement>('.card.active') : null,
              )}>
              <span>
                <small>
                  {game ? 'Game' : !card.available ? 'Coming soon' : 'Lesson'}
                  {#if progress?.completed} <span role="img" aria-label="Completed">✓</span>{/if}
                </small>
                {card.title}
              </span>
              {#if card.available}<span class="chevron" aria-hidden="true"></span>{/if}
            </button>
            {#if lesson}
              <div class="preview" style:view-transition-name={`amt-preview-${topic.id}`}>
                <LessonPreview {lesson} {progress} isGame={game} />
              </div>
            {/if}
          </li>
        {/each}
      </ol>
    {/if}
  </div>
</div>

<style>
  .node {
    --accent: #27796f;
    container-type: inline-size;
    background: #fffefa;
    border: 2px solid #ded8ca;
    border-radius: 20px;
    box-shadow: 0 6px 18px #3929130d;
  }
  .node[data-topic="melody"] { --accent: #b94732; }
  .node[data-topic="harmony"] { --accent: #985713; }
  .node:is(.expanded, :hover) { border-color: var(--accent); }
  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    background: transparent;
    border: 0;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: 16px;
  }
  button:disabled { cursor: default; }
  .topic {
    padding: 1.1rem 1rem;
    font-weight: 800;
    font-size: 1.2rem;
  }
  svg { flex: none; color: var(--accent); }
  small {
    display: block;
    color: var(--accent);
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1.5;
  }
  .chevron {
    margin: 0 0.3rem 0 auto;
    width: 0.5rem;
    height: 0.5rem;
    flex: none;
    border: solid var(--accent);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }
  [aria-expanded="true"] .chevron { transform: rotate(225deg); }
  .cards {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin: 0;
    padding: 0 0.75rem 0.75rem;
    list-style: none;
  }
  .card button {
    min-height: 4.5rem;
    padding: 0.75rem;
    background: #faf8f3;
    border: 1px solid #ded8ca;
    border-radius: 12px;
    font-weight: 700;
  }
  .card button:disabled { cursor: default; color: var(--amt-muted); }
  .card button:enabled:hover, .active button {
    background: color-mix(in srgb, var(--accent) 9%, white);
    border-color: var(--accent);
  }
  .node { view-transition-class: amt-frame; }
  button, .preview { view-transition-class: amt-content; }
</style>

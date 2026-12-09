<script lang="ts">
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  import type { OutlineRow } from './outline';
  import { rowTypeLabels } from './outline';
  import { getLessonDefinition } from './lessons';
  import type { LessonProgressByCode } from './lessonProgress';
  import LessonPreview from './LessonPreview.svelte';
  import OutlineRowComponent from './OutlineRow.svelte';

  let { row, depth = 0, progressByCode = {} }: {
    row: OutlineRow;
    depth?: number;
    progressByCode?: LessonProgressByCode;
  } = $props();
  let isExpanded = $state(untrack(() => row.id === 'pitch-introduction'));
  let lesson = $derived(row.type === 'lesson' && row.available !== false && row.code
    ? getLessonDefinition(row.code) : undefined);
  let progress = $derived(lesson ? progressByCode[lesson.code] : undefined);
  let isCompleted = $derived(progress?.completed ?? false);
  let panelId = $derived('children-' + row.id);

  function getRowLabel(currentRow: OutlineRow): string {
    if (currentRow.variant === 'game') return 'Game';
    const baseLabel = rowTypeLabels[currentRow.type];
    return currentRow.code ? `${baseLabel} ${currentRow.code}` : baseLabel;
  }

  function isCollapsible(currentRow: OutlineRow): boolean {
    return currentRow.type === 'course' && Boolean(currentRow.children?.length);
  }
</script>

{#snippet heading()}
  <span class="outline-row-heading">
    <span class="outline-row-type">{getRowLabel(row)}</span>
    <span class="outline-row-title">
      <span class:is-completed={isCompleted}>{row.title}</span>
      {#if isCompleted}
        <span class="completion-check" aria-hidden="true">✓</span>
      {/if}
    </span>
  </span>
{/snippet}

{#snippet chevron()}
  <span class="outline-row-toggle" aria-hidden="true">
    <span class="outline-row-chevron" class:is-expanded={isExpanded}></span>
  </span>
{/snippet}

<div class="outline-row-node" class:is-game={row.variant === 'game'} style={`--outline-depth:${depth};`}>
  {#if lesson}
    <button
      class="outline-row-card outline-row-disclosure row-type-lesson"
      type="button"
      aria-expanded={isExpanded}
      aria-controls={panelId}
      aria-label={`${getRowLabel(row)}: ${row.title}${isCompleted ? ', completed' : ''}`}
      onclick={() => { isExpanded = !isExpanded; }}
    >
      {@render heading()}
      {@render chevron()}
    </button>
    <div id={panelId} hidden={!isExpanded}>
      {#if isExpanded}
        <LessonPreview {lesson} {progress} isGame={row.variant === 'game'} />
      {/if}
    </div>
  {:else if row.type === 'lesson' && row.available === false}
    <button
      class="outline-row-card outline-row-unavailable row-type-lesson"
      type="button"
      disabled
      aria-label={`Lesson ${row.code}: ${row.title}, not yet available`}
    >
      {@render heading()}
    </button>
  {:else if isCollapsible(row)}
    <button
      class="outline-row-card outline-row-disclosure row-type-course"
      type="button"
      aria-expanded={isExpanded}
      aria-label={isExpanded ? `Collapse ${row.title}` : `Expand ${row.title}`}
      aria-controls={panelId}
      onclick={() => { isExpanded = !isExpanded; }}
    >
      {@render heading()}
      {@render chevron()}
    </button>
  {:else}
    <article class={`outline-row-card row-type-${row.type}`}>
      {@render heading()}
    </article>
  {/if}

  {#if row.children?.length && (!isCollapsible(row) || isExpanded)}
    <div
      id={panelId}
      class="outline-row-children"
      role="list"
      aria-label={`${row.title} child rows`}
      transition:slide|local={{ duration: 190, easing: cubicOut }}
    >
      {#each row.children as child (child.id)}
        <div class="outline-row-child" role="listitem">
          <OutlineRowComponent row={child} depth={depth + 1} {progressByCode} />
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .outline-row-node {
    position: relative;
    padding-inline-start: calc(var(--outline-depth) * 1.15rem + var(--game-indent, 0rem));
  }

  .outline-row-node.is-game {
    --game-indent: 1rem;
  }

  .outline-row-card {
    display: grid;
    gap: 0.58rem;
    padding: 0.92rem 0.98rem;
    border-radius: 16px;
    border: 1px solid rgba(67, 52, 31, 0.16);
    background: rgba(255, 255, 255, 0.84);
    box-shadow: 0 14px 32px rgba(53, 39, 23, 0.09);
  }

  .outline-row-unavailable,
  .outline-row-disclosure {
    width: 100%;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }

  .outline-row-disclosure {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .outline-row-unavailable {
    cursor: not-allowed;
  }

  .outline-row-disclosure:hover,
  .outline-row-disclosure:focus-visible,
  .outline-row-disclosure[aria-expanded="true"].row-type-lesson {
    border-color: rgba(47, 141, 131, 0.5);
    background: rgba(230, 245, 240, 0.95);
  }

  .outline-row-node.is-game > .outline-row-card {
    background: #f3eefb;
    border-color: #d8cbe9;
  }

  .outline-row-node.is-game > .outline-row-card:is(:hover, :focus-visible, [aria-expanded="true"]) {
    background: #ede4f8;
    border-color: #bda7d7;
  }

  .is-completed {
    text-decoration: line-through;
  }

  .completion-check {
    display: inline-block;
    margin-left: 0.4rem;
    color: #24733d;
    font-weight: 800;
  }

  .outline-row-heading {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-width: 0;
  }

  .outline-row-title {
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 1.08rem;
    font-weight: 700;
    line-height: 1.05;
    color: #1e2620;
  }

  .outline-row-type {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.18rem 0.5rem;
    border-radius: 999px;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #17322d;
    background: rgba(47, 141, 131, 0.16);
    border: 1px solid rgba(47, 141, 131, 0.26);
  }

  .outline-row-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    flex: 0 0 auto;
    border-radius: 999px;
    border: 1px solid rgba(30, 41, 50, 0.14);
    background: rgba(255, 255, 255, 0.78);
    color: #475048;
  }

  .outline-row-chevron {
    width: 0.6rem;
    height: 0.6rem;
    border-right: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: rotate(45deg) translateY(-1px);
    transition: transform 0.19s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .outline-row-chevron.is-expanded {
    transform: rotate(-135deg) translateY(-1px);
  }

  .outline-row-children {
    position: relative;
    display: grid;
    gap: 0.7rem;
    margin-top: 0.7rem;
    padding-left: 1.2rem;
  }

  .outline-row-children::before {
    content: '';
    position: absolute;
    left: 0.4rem;
    top: 0.15rem;
    bottom: 0.5rem;
    width: 1px;
    background: linear-gradient(180deg, rgba(95, 102, 95, 0.34), rgba(95, 102, 95, 0.12));
  }

  .outline-row-child {
    position: relative;
  }

  .outline-row-child::before {
    content: '';
    position: absolute;
    top: 1.15rem;
    left: -0.8rem;
    width: 0.8rem;
    height: 1px;
    background: rgba(95, 102, 95, 0.3);
  }

  .row-type-course {
    background: linear-gradient(145deg, rgba(255, 251, 243, 0.96), rgba(248, 239, 221, 0.92));
    border-color: rgba(197, 123, 47, 0.26);
  }

  .row-type-course .outline-row-type {
    color: #7d4b17;
    background: rgba(197, 123, 47, 0.16);
    border-color: rgba(197, 123, 47, 0.28);
  }

  .row-type-lesson .outline-row-type {
    color: #7a3f18;
    background: rgba(204, 91, 68, 0.14);
    border-color: rgba(204, 91, 68, 0.26);
  }

  @media (max-width: 720px) {
    .outline-row-node {
      padding-inline-start: calc(var(--outline-depth) * 0.8rem + var(--game-indent, 0rem));
    }

    .outline-row-node.is-game { --game-indent: 0.65rem; }

    .outline-row-card {
      padding: 0.82rem 0.86rem;
    }

    .outline-row-children {
      padding-left: 0.9rem;
    }

    .outline-row-child::before {
      left: -0.62rem;
      width: 0.62rem;
    }
  }
</style>

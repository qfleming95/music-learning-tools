<script lang="ts">
  import { onMount } from 'svelte';
  import { shouldReduceMotion } from '@mlt/motion-preference';

  import OutlineRow from './OutlineRow.svelte';
  import TheoryPortalHeader from './TheoryPortalHeader.svelte';
  import {
    foundations, branches, chordDegrees, tonicDigitalPatterns, improvisationBranches, diatonicModes,
    intervalBranches, counterpointSequence, diatonicChords, advancedThreeNoteChords, fourNoteChords,
    chordInversions, chordProgressions, chordProgressionsWithInversions, chordProgressionsThree,
    diatonicFourNoteChords, type Topic,
  } from './outline';
  import { lessonProgress, lessonProgressKey, type LessonProgressByCode } from './lessonProgress';

  const [melodyTopic, harmonyTopic] = branches;
  const [firstSpecies, secondSpecies] = counterpointSequence;

  let progressByCode = $state<LessonProgressByCode>({});
  let selected = $state<string>();
  let settingsOpen = $state(false);
  let settingsTrigger: HTMLElement;
  const branchSelected = $derived(branches.some(topic => topic.id === selected));
  const intervalBranchSelected = $derived(intervalBranches.some(topic => topic.id === selected));
  const descendantSelected = $derived(
    chordDegrees.id === selected || diatonicChords.id === selected || secondSpecies.id === selected,
  );
  const improvisationBranchSelected = $derived(
    chordProgressionsWithInversions.id === selected || improvisationBranches.some(topic => topic.id === selected),
  );
  const tonicColumnSelected = $derived(
    selected === tonicDigitalPatterns.id || selected === chordInversions.id ||
    selected === chordProgressions.id || selected === diatonicFourNoteChords.id,
  );

  const connections: {
    from: string;
    to: string[];
    bendAfter?: Record<string, string>;
    bendBefore?: Record<string, string>;
  }[] = [
    ...foundations.slice(1).map((topic, index) => ({ from: foundations[index].id, to: [topic.id] })),
    { from: 'diatonic-scale', to: branches.map(topic => topic.id) },
    {
      from: 'melody',
      to: [chordDegrees.id, tonicDigitalPatterns.id],
      bendAfter: { [tonicDigitalPatterns.id]: chordDegrees.id },
    },
    { from: chordDegrees.id, to: [tonicDigitalPatterns.id, chordInversions.id] },
    { from: tonicDigitalPatterns.id, to: improvisationBranches.map(topic => topic.id) },
    ...improvisationBranches.map(topic => ({ from: topic.id, to: [diatonicModes.id] })),
    { from: 'harmony', to: intervalBranches.map(topic => topic.id) },
    { from: 'counterpoint', to: [firstSpecies.id] },
    { from: firstSpecies.id, to: [secondSpecies.id] },
    {
      from: 'chords-i',
      to: [chordDegrees.id, advancedThreeNoteChords.id, fourNoteChords.id],
      bendBefore: {
        [chordDegrees.id]: advancedThreeNoteChords.id,
        [fourNoteChords.id]: advancedThreeNoteChords.id,
      },
    },
    { from: advancedThreeNoteChords.id, to: [diatonicChords.id] },
    { from: 'intervals-iii', to: [fourNoteChords.id] },
    { from: diatonicChords.id, to: [chordInversions.id, chordProgressions.id, diatonicFourNoteChords.id] },
    { from: chordProgressions.id, to: [chordProgressionsWithInversions.id] },
    { from: chordInversions.id, to: [chordProgressionsWithInversions.id] },
    { from: fourNoteChords.id, to: [diatonicFourNoteChords.id] },
    { from: chordProgressionsWithInversions.id, to: [chordProgressionsThree.id] },
    {
      from: diatonicFourNoteChords.id,
      to: [chordProgressionsThree.id],
      bendAfter: { [chordProgressionsThree.id]: chordProgressionsWithInversions.id },
    },
  ];

  let runPlannerTransition = (update: () => Promise<void>) => {
    document.startViewTransition(update);
  };

  function drawConnections(path: HTMLElement) {
    const line = path.querySelector<SVGPathElement>('.connections path');
    if (!line) return;
    const stroke = line;

    const cards = Array.from(path.querySelectorAll<HTMLElement>('[data-topic]')).flatMap(card => {
      const id = card.dataset.topic;
      const heading = card.querySelector('[data-topic-heading]');
      return id && heading ? [{ id, card, heading }] : [];
    });

    type Anchor = { left: number; right: number; y: number };

    function readAnchors() {
      return new Map(cards.map(({ id, card, heading }) => {
        const bounds = card.getBoundingClientRect();
        const header = heading.getBoundingClientRect();
        return [id, {
          left: bounds.left,
          right: bounds.right,
          y: header.top + header.height / 2,
        }];
      }));
    }

    function draw(anchors: Map<string, Anchor>, origin: DOMRect) {
      const paths: string[] = [];
      const x = (value: number) => value - origin.left;
      const y = (value: number) => value - origin.top;
      function curve(startX: number, startY: number, endX: number, endY: number) {
        const midX = x((startX + endX) / 2);
        return `C ${midX} ${y(startY)}, ${midX} ${y(endY)}, ${x(endX)} ${y(endY)}`;
      }

      for (const connection of connections) {
        const from = anchors.get(connection.from);
        const destinations = connection.to.flatMap(id => {
          const anchor = anchors.get(id);
          return anchor ? [{ id, ...anchor }] : [];
        });
        if (!from || !destinations.length) continue;

        const gap = Math.min(...destinations.map(to => to.left)) - from.right;
        const splitX = from.right + (destinations.length > 1 ? gap / 4 : 0);
        if (splitX > from.right) paths.push(`M ${x(from.right)} ${y(from.y)} H ${x(splitX)}`);

        for (const to of destinations) {
          // Bend in the space between cards so connections can pass above or below intervening nodes.
          const after = anchors.get(connection.bendAfter?.[to.id] ?? '');
          const before = anchors.get(connection.bendBefore?.[to.id] ?? '');
          const curveStart = Math.max(splitX, after?.right ?? splitX);
          const curveEnd = Math.max(curveStart, Math.min(to.left, before?.left ?? to.left));
          paths.push(`M ${x(splitX)} ${y(from.y)} H ${x(curveStart)} ${curve(curveStart, from.y, curveEnd, to.y)} H ${x(to.left)}`);
        }
      }

      stroke.setAttribute('d', paths.join(' '));
    }

    let activeTransition: ViewTransition | undefined;
    let clock: Animation | undefined;
    let frame = 0;

    function stopAnimation() {
      cancelAnimationFrame(frame);
      clock?.cancel();
      clock = undefined;
    }

    function update() {
      if (!activeTransition) draw(readAnchors(), path.getBoundingClientRect());
    }

    runPlannerTransition = (updateLayout) => {
      activeTransition?.skipTransition();
      stopAnimation();
      const previous = readAnchors();
      const styles = getComputedStyle(path);
      const duration = Number.parseFloat(styles.getPropertyValue('--amt-layout-duration'));
      const easing = styles.getPropertyValue('--amt-layout-easing').trim();
      let next: Map<string, Anchor>;
      let origin: DOMRect;

      const transition = document.startViewTransition(async () => {
        await updateLayout();
        if (activeTransition !== transition) return;
        next = readAnchors();
        origin = path.getBoundingClientRect();
        // Keep the old screen positions even if opening the card scrolled the map.
        draw(previous, origin);
      });
      activeTransition = transition;

      void transition.ready.then(() => {
        if (activeTransition !== transition) return;
        const cardMotion = document.getAnimations().find(({ effect }) =>
          effect instanceof KeyframeEffect && effect.pseudoElement?.startsWith('::view-transition-group(amt-node-'),
        );
        const timing = stroke.animate([], { duration, easing, fill: 'both' });
        if (cardMotion?.startTime != null) timing.startTime = cardMotion.startTime;
        clock = timing;

        function animate() {
          if (activeTransition !== transition) return;
          const progress = timing.effect?.getComputedTiming().progress ?? 0;
          const interpolate = (from: number, to: number) => from + (to - from) * progress;
          const anchors = new Map([...next].map(([id, end]) => {
            const start = previous.get(id) ?? end;
            return [id, {
              left: interpolate(start.left, end.left),
              right: interpolate(start.right, end.right),
              y: interpolate(start.y, end.y),
            }];
          }));
          draw(anchors, origin);
          if (progress < 1) frame = requestAnimationFrame(animate);
        }
        animate();
      }, () => { /* A superseded or skipped transition needs no animation. */ });

      function finish() {
        if (activeTransition !== transition) return;
        activeTransition = undefined;
        stopAnimation();
        update();
      }
      void transition.finished.then(finish, finish);
    };

    const observer = new ResizeObserver(update);
    observer.observe(path);
    for (const { card, heading } of cards) {
      observer.observe(card);
      observer.observe(heading);
    }
    update();
    return {
      destroy() {
        observer.disconnect();
        activeTransition?.skipTransition();
        activeTransition = undefined;
        stopAnimation();
      },
    };
  }

  function scrollPath(viewport: HTMLElement) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let target = 0;
    let position = 0;
    let lastTime = 0;
    let lastScrollLeft = 0;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function animate(time: number) {
      // Yield to native scrolling or a card being scrolled into view.
      if (viewport.scrollLeft !== lastScrollLeft) {
        stop();
        return;
      }

      target = Math.min(target, viewport.scrollWidth - viewport.clientWidth);
      const easing = 1 - Math.exp(-(time - lastTime) / 65);
      lastTime = time;
      position += (target - position) * easing;
      const finished = Math.abs(target - position) < 1 || reducedMotion.matches || shouldReduceMotion();
      viewport.scrollLeft = finished ? target : position;
      lastScrollLeft = viewport.scrollLeft;
      frame = finished ? 0 : requestAnimationFrame(animate);
    }

    function onWheel(event: WheelEvent) {
      if (!event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
        stop();
        return;
      }

      if (viewport.scrollHeight > viewport.clientHeight &&
        event.target instanceof Element && event.target.closest('[data-topic].expanded')) {
        stop();
        return;
      }

      const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientWidth : 1;
      const end = viewport.scrollWidth - viewport.clientWidth;
      const current = viewport.scrollLeft;
      if (current !== lastScrollLeft) stop();
      if (end <= 0 || (!frame && (event.deltaY < 0 ? current <= 0 : current >= end - 0.5))) return;

      event.preventDefault();
      const base = frame ? target : current;
      target = Math.max(0, Math.min(end, base + event.deltaY * scale));
      if (reducedMotion.matches || shouldReduceMotion()) {
        stop();
        viewport.scrollLeft = target;
      } else if (!frame) {
        position = lastScrollLeft = current;
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return {
      destroy() {
        stop();
        viewport.removeEventListener('wheel', onWheel);
      },
    };
  }

  onMount(() => {
    progressByCode = lessonProgress.read();
    const syncProgress = (event: StorageEvent) => {
      if (event.key === lessonProgressKey || event.key === null) {
        progressByCode = lessonProgress.read();
      }
    };
    window.addEventListener('storage', syncProgress);
    return () => window.removeEventListener('storage', syncProgress);
  });

  function clearProgress(): void {
    settingsOpen = false;
    settingsTrigger.focus();
    if (!window.confirm('Are you sure? This will erase your lesson completions and last attempted dates.')) return;
    lessonProgress.clear();
    progressByCode = {};
  }

  const settingsIconHref = new URL('../../student-notation-ui/public/assets/icons/settings.svg', import.meta.url).href;
</script>

<div id="amateur-music-theory-app" class="amt-app portal-app">
  <TheoryPortalHeader title="Amateur Music Theory">
    {#snippet actions()}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape dismisses the disclosure from either control.) -->
      <details class="settings" bind:open={settingsOpen}
        onfocusout={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) settingsOpen = false;
        }}
        onkeydown={(event) => {
          if (event.key === 'Escape' && settingsOpen) {
            settingsOpen = false;
            settingsTrigger.focus();
          }
        }}>
        <summary class="home-link" bind:this={settingsTrigger} aria-label="Settings" title="Settings">
          <img src={settingsIconHref} alt="" class="home-link-icon" />
        </summary>
        <div class="settings-panel">
          <button class="clear-progress" type="button" onclick={clearProgress}>Clear Progress</button>
        </div>
      </details>
    {/snippet}
  </TheoryPortalHeader>

  {#snippet node(topic: Topic)}
    <OutlineRow {topic} {progressByCode} expanded={selected === topic.id}
      runTransition={(update) => runPlannerTransition(update)}
      toggle={() => selected = selected === topic.id ? undefined : topic.id} />
  {/snippet}
  <section class="planner-shell" aria-label="Learning paths">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to be able to focus and scroll the map.) -->
    <div class="path-viewport" role="region" aria-label="Scrollable topic map" tabindex="0" use:scrollPath>
      <div class="path" use:drawConnections>
        <svg class="connections" aria-hidden="true">
          <path />
        </svg>
        {#each foundations as topic (topic.id)}
          <div class="stage" class:wide={selected === topic.id}>{@render node(topic)}</div>
        {/each}
        <div class="fork" class:wide={branchSelected} class:interval-wide={intervalBranchSelected}
          class:advanced-wide={selected === advancedThreeNoteChords.id || selected === firstSpecies.id}
          class:descendant-wide={descendantSelected}
          class:tonic-wide={tonicColumnSelected}
          class:improvisation-wide={improvisationBranchSelected}
          class:progressions-iii-wide={selected === chordProgressionsThree.id || selected === diatonicModes.id}>
          <div class="path-backdrop melody-backdrop" aria-hidden="true"></div>
          <div class="path-backdrop harmony-backdrop" aria-hidden="true"></div>
          <div class="melody-layout">
            <div class="branch melody-branch">
              <h2 class="path-heading">Diatonic Melody</h2>
              <section class="horizontal-perspective" aria-labelledby="horizontal-perspective-title">
                <h3 id="horizontal-perspective-title">Horizontal Perspective</h3>
                <div class="perspective-topic">{@render node(melodyTopic)}</div>
              </section>
            </div>
            <section class="improvisation" aria-labelledby="improvisation-title">
              <h3 id="improvisation-title">Improvisation</h3>
              <div class="tonic-patterns">{@render node(tonicDigitalPatterns)}</div>
              <div class="improvisation-branches" role="group" aria-label="Branches from Tonic Digital Patterns">
                {#each improvisationBranches as topic (topic.id)}
                  {@render node(topic)}
                {/each}
              </div>
            </section>
            <section class="modes-panel" aria-labelledby="modes-title">
              <h3 id="modes-title">Modes</h3>
              {@render node(diatonicModes)}
            </section>
          </div>
          <div class="branch harmony-branch">
            <h2 class="path-heading">Diatonic Harmony</h2>
            {@render node(harmonyTopic)}
          </div>
          <div class="subtopics" role="group" aria-label="Branches from Intervals II">
            {#each intervalBranches as child, index (child.id)}
              {#if child.id === 'counterpoint'}
                <section class="species-counterpoint" aria-labelledby="species-counterpoint-title">
                  <h3 id="species-counterpoint-title">Species Counterpoint</h3>
                  <div class="branch">{@render node(child)}</div>
                  {#each counterpointSequence as species (species.id)}
                    <div class="branch">{@render node(species)}</div>
                  {/each}
                </section>
              {:else}
                <div class="branch" style:grid-row={index + 1}>{@render node(child)}</div>
              {/if}
            {/each}
          </div>
          <div class="advanced-chords-branch">{@render node(advancedThreeNoteChords)}</div>
          <section class="vertical-perspective" aria-labelledby="vertical-perspective-title">
            <div class="vertical-melody">
              <h3 id="vertical-perspective-title">Vertical Perspective</h3>
              {@render node(chordDegrees)}
            </div>
            <div class="vertical-harmony">
              {@render node(diatonicChords)}
            </div>
          </section>
          <div class="four-note-branch" class:wide={selected === fourNoteChords.id}>{@render node(fourNoteChords)}</div>
          <div class="inversions-branch">{@render node(chordInversions)}</div>
          <div class="progressions-branch">{@render node(chordProgressions)}</div>
          <div class="progressions-with-inversions-branch">{@render node(chordProgressionsWithInversions)}</div>
          <div class="diatonic-four-note-branch">{@render node(diatonicFourNoteChords)}</div>
          <div class="progressions-iii-branch">{@render node(chordProgressionsThree)}</div>
          <section class="chromatic-harmony" aria-labelledby="chromatic-harmony-title">
            <h2 id="chromatic-harmony-title" class="path-heading">Chromatic Harmony</h2>
          </section>
        </div>
      </div>
    </div>
  </section>
</div>

<style>
  .portal-app {
    width: 100%;
    height: 100vh;
    height: 100dvh;
    padding: 0;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    row-gap: 0.45rem;
  }

  .planner-shell {
    min-width: 0;
  }

  .planner-shell {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    padding-block-start: 0.25rem;
    padding-inline: 0;
    view-transition-name: amt-path;
    view-transition-class: amt-frame;
  }

  :global(::view-transition-group(.amt-frame)),
  :global(::view-transition-group(.amt-content)) {
    animation-duration: var(--amt-layout-duration);
    animation-timing-function: var(--amt-layout-easing);
  }
  :global(::view-transition-old(.amt-frame)),
  :global(::view-transition-new(.amt-frame)) {
    height: 100%;
  }
  :global(::view-transition-old(.amt-content)),
  :global(::view-transition-new(.amt-content)) {
    height: 100%;
    object-fit: none;
    object-position: left top;
  }
  :global(::view-transition-old(amt-connections)) { display: none; }
  :global(::view-transition-group(amt-connections)),
  :global(::view-transition-new(amt-connections)) { animation: none; }
  :global(::view-transition-new(amt-connections)) { mix-blend-mode: normal; }

  .path-viewport {
    --path-inset: clamp(0.75rem, 2vw, 1.25rem);
    overflow: auto;
    container-type: inline-size;
    scroll-padding-inline: var(--path-inset);
  }
  .path {
    --path-heading-height: 1.75rem;
    --card-limit: calc(100cqi - 2 * var(--path-inset));
    --topic-width: min(18rem, var(--card-limit));
    --expanded-width: min(38rem, var(--card-limit));
    --gap: clamp(2rem, 4vw, 4rem);
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--gap);
    width: max-content;
    min-width: 100%;
    padding-inline: var(--path-inset);
    padding-block: 0.5rem 1.25rem;
  }
  .connections {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
    fill: none;
    stroke: #57978e;
    stroke-width: 3;
    stroke-linecap: round;
    view-transition-name: amt-connections;
    view-transition-class: amt-content;
  }
  .stage, .fork {
    position: relative;
    flex: 1 0 var(--topic-width);
    min-width: 0;
  }
  .stage.wide { flex-basis: var(--expanded-width); }
  .fork {
    display: grid;
    flex: 1 0 auto;
    isolation: isolate;
    --main-column: var(--topic-width);
    --branch-column: var(--topic-width);
    --advanced-column: var(--topic-width);
    --descendant-column: var(--topic-width);
    --tonic-column: var(--topic-width);
    --improvisation-column: var(--topic-width);
    --progressions-iii-column: var(--topic-width);
    --section-space: 1.25rem;
    grid-template-columns: var(--main-column) var(--branch-column) [advanced-start] var(--advanced-column)
      [diatonic-start] var(--descendant-column)
      [improvisation-start] var(--tonic-column) [inversions-end] var(--improvisation-column)
      [progressions-iii-start] var(--progressions-iii-column) [diatonic-end] var(--topic-width);
    grid-template-rows: [melody-top] auto [melody-vertical] auto [harmony-top] auto
      [chords-end] auto [progressions-end] auto [species-start] auto;
    column-gap: var(--gap);
    row-gap: 0.75rem;
    align-items: start;
  }
  .path-backdrop,
  .horizontal-perspective,
  .vertical-perspective,
  .improvisation,
  .modes-panel,
  .species-counterpoint,
  .chromatic-harmony {
    corner-shape: squircle;
    view-transition-class: amt-frame;
  }
  .path-backdrop {
    position: absolute;
    grid-column: 1 / diatonic-end;
    inset: -0.45rem;
    border: 1px solid;
    border-radius: 1.75rem;
    pointer-events: none;
    z-index: -1;
  }
  .melody-backdrop {
    grid-row: melody-top / harmony-top;
    inset-block-end: calc(var(--section-space) - 0.45rem);
    background: #f9e6df;
    border-color: #ebc9bc;
    view-transition-name: amt-melody-backdrop;
  }
  .harmony-backdrop {
    grid-row: harmony-top / -1;
    background: #f6ebd4;
    border-color: #e5d1a8;
    view-transition-name: amt-harmony-backdrop;
  }
  .fork.wide { --main-column: var(--expanded-width); }
  .fork.interval-wide { --branch-column: var(--expanded-width); }
  .fork.advanced-wide { --advanced-column: var(--expanded-width); }
  .fork.descendant-wide { --descendant-column: var(--expanded-width); }
  .fork.tonic-wide { --tonic-column: var(--expanded-width); }
  .fork.improvisation-wide { --improvisation-column: var(--expanded-width); }
  .fork.progressions-iii-wide { --progressions-iii-column: var(--expanded-width); }
  .melody-layout {
    grid-area: melody-top / 1 / harmony-top / diatonic-end;
    display: grid;
    grid-template-columns: subgrid;
    grid-template-rows: subgrid;
    align-self: stretch;
    align-items: start;
    min-width: 0;
  }
  .melody-branch,
  .harmony-branch {
    padding-top: var(--path-heading-height);
  }
  .melody-branch {
    grid-area: 1 / 1 / 2 / improvisation-start;
  }
  .harmony-branch { grid-area: harmony-top / 1 / chords-end / 2; }
  .horizontal-perspective {
    margin-inline: -0.2rem;
    padding: 0.45rem;
    border: 1px solid #ebc9bc;
    border-radius: 1.25rem;
    background: #fff4ee;
    view-transition-name: amt-horizontal-perspective;
  }
  .horizontal-perspective h3,
  .vertical-perspective h3,
  .improvisation h3,
  .modes-panel h3,
  .species-counterpoint h3 {
    margin: 0 0 0.35rem 0.35rem;
    color: #873c34;
    font-size: 0.9rem;
    line-height: 1.35rem;
    view-transition-class: amt-content;
  }
  .horizontal-perspective h3 { view-transition-name: amt-horizontal-perspective-heading; }
  .perspective-topic { width: var(--main-column); }
  .vertical-perspective {
    grid-area: melody-vertical / diatonic-start / chords-end / improvisation-start;
    display: grid;
    grid-template-rows: subgrid;
    align-self: stretch;
    margin: 0 -0.2rem -0.2rem;
    padding: 0.45rem;
    border: 1px solid #abc8c2;
    border-radius: 1.25rem;
    background: #eef6f4;
    view-transition-name: amt-vertical-perspective;
  }
  .vertical-perspective h3 {
    color: #27665e;
    view-transition-name: amt-vertical-perspective-heading;
  }
  .vertical-melody { padding-bottom: var(--section-space); }
  .vertical-harmony {
    align-self: start;
    padding-top: var(--path-heading-height);
  }
  .inversions-branch {
    grid-area: harmony-top / improvisation-start / chords-end / inversions-end;
    padding-top: var(--path-heading-height);
  }
  .progressions-branch {
    grid-area: chords-end / improvisation-start / progressions-end / inversions-end;
  }
  .progressions-with-inversions-branch {
    grid-area: chords-end / inversions-end / progressions-end / progressions-iii-start;
  }
  .advanced-chords-branch {
    grid-area: harmony-top / advanced-start / chords-end / diatonic-start;
    padding-top: var(--path-heading-height);
  }
  .four-note-branch {
    grid-area: chords-end / advanced-start / progressions-end / improvisation-start;
    justify-self: center;
    width: var(--topic-width);
    /* Keep the card between the two column centers when either column widens. */
    translate: calc((var(--advanced-column) - var(--descendant-column)) / 4);
  }
  .four-note-branch.wide { width: var(--expanded-width); }
  .diatonic-four-note-branch {
    grid-area: progressions-end / improvisation-start / species-start / inversions-end;
  }
  .progressions-iii-branch {
    grid-area: chords-end / progressions-iii-start / progressions-end / diatonic-end;
  }
  .improvisation,
  .modes-panel {
    align-self: stretch;
    margin: var(--path-heading-height) -0.2rem calc(var(--section-space) - 0.2rem);
    padding: 0.45rem;
    border: 1px solid;
    border-radius: 1.25rem;
  }
  .improvisation {
    grid-area: 1 / improvisation-start / 3 / progressions-iii-start;
    display: grid;
    grid-template-columns: subgrid;
    align-content: start;
    align-items: start;
    border-color: #d4c4df;
    background: #f6eff8;
    view-transition-name: amt-improvisation;
  }
  .improvisation h3 {
    grid-column: 1 / -1;
    color: #644876;
    view-transition-name: amt-improvisation-heading;
  }
  .tonic-patterns { grid-column: 1; }
  .improvisation-branches {
    grid-column: 2;
    display: grid;
    gap: 0.75rem;
  }
  .modes-panel {
    grid-area: 1 / progressions-iii-start / 3 / -1;
    border-color: #b9c9e0;
    background: #eef3fb;
    view-transition-name: amt-modes-panel;
  }
  .modes-panel h3 {
    color: #3b567a;
    view-transition-name: amt-modes-heading;
  }
  .path-heading {
    position: absolute;
    top: 0;
    left: 0.6rem;
    margin: 0;
    color: #873c34;
    font-size: 0.95rem;
    line-height: 1.4rem;
    view-transition-name: amt-melody-heading;
    view-transition-class: amt-content;
  }
  .harmony-branch > .path-heading {
    color: #79521d;
    view-transition-name: amt-harmony-heading;
  }
  .chromatic-harmony {
    grid-area: melody-top / diatonic-end / -1 / -1;
    align-self: stretch;
    position: relative;
    margin: -0.45rem;
    border: 1px solid #cfc1df;
    border-radius: 1.75rem;
    background: #efe8f6;
    view-transition-name: amt-chromatic-harmony;
  }
  .chromatic-harmony > .path-heading {
    top: 0.45rem;
    left: 1.05rem;
    color: #644876;
    view-transition-name: amt-chromatic-harmony-heading;
  }
  .branch { position: relative; min-width: 0; }
  .subtopics {
    grid-area: harmony-top / 2 / -1 / inversions-end;
    display: grid;
    grid-template-columns: subgrid;
    grid-template-rows: subgrid;
    align-self: stretch;
    align-items: start;
  }
  .subtopics > .branch { grid-column: 1; }
  .subtopics > .branch:first-child { padding-top: var(--path-heading-height); }
  .species-counterpoint {
    grid-column: 1 / improvisation-start;
    grid-row: species-start;
    display: grid;
    grid-template-columns: subgrid;
    align-items: start;
    margin-block-start: -2.5rem;
    margin-inline: -0.2rem;
    padding: 0.45rem;
    border: 1px solid #e5d1a8;
    border-radius: 1.25rem;
    background: #fff7e7;
    view-transition-name: amt-species-counterpoint;
  }
  .species-counterpoint h3 {
    grid-column: 1 / -1;
    color: #79521d;
    view-transition-name: amt-species-counterpoint-heading;
  }
  .settings {
    position: absolute;
    inset-block-start: 0.75rem;
    inset-inline-end: 1rem;
    z-index: 1;
  }
  .settings summary { list-style: none; cursor: pointer; }
  .settings summary::-webkit-details-marker { display: none; }
  .settings summary:focus-visible { outline: 2px solid #27796f; outline-offset: 2px; }
  .settings-panel {
    position: absolute;
    inset-block-start: calc(100% + 0.4rem);
    inset-inline-end: 0;
    padding: 0.3rem;
    border: 1px solid rgba(102, 75, 40, 0.24);
    border-radius: 12px;
    background: #fffefa;
    box-shadow: 0 6px 18px #39291326;
  }
  .clear-progress {
    padding: 0.5rem 0.75rem;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--amt-text);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .clear-progress:hover {
    background: rgba(204, 91, 68, 0.14);
  }
</style>

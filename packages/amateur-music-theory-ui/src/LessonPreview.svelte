<script lang="ts">
  import { getPitchByMidi } from '@mlt/pitch-data';
  import { getSectionPreview } from './lessonPreviews';
  import { getLessonMusicalIntro, type LessonDefinition, type LessonSection } from './lessons';
  import { lessonHref } from './lessonRoute';
  import type { LessonProgressEntry } from './lessonProgress';

  let { lesson, progress, isGame = false }: {
    lesson: LessonDefinition;
    progress?: LessonProgressEntry;
    isGame?: boolean;
  } = $props();

  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  let lastAttemptedAt = $derived(progress?.lastAttemptedAt ?? null);
  let status = $derived(progress?.completed ? 'Completed' : lastAttemptedAt !== null ? 'In progress' : 'Not started');
  let musicalIntro = $derived(getLessonMusicalIntro(lesson.code));
  let segments = $derived(musicalIntro ? [musicalIntro, ...lesson.sections] : lesson.sections);

  function makeSnapshot(section: LessonSection) {
    const preview = getSectionPreview(section.id);
    if (!preview?.notes.length) return null;

    const pitches = preview.notes.map(note => note.midi);
    const low = Math.min(...pitches);
    const high = Math.max(...pitches);
    const range = Math.max(12, high - low + 4);
    const center = (high + low) / 2;
    const top = (midi: number) => 50 + (center - midi) / range * 100;
    const firstMidi = Math.floor(center - range / 2) + 1;
    const lines = Array.from({ length: range }, (_, index) => firstMidi + index).flatMap(midi => {
      const row = getPitchByMidi(midi);
      const position = top(midi);
      return row?.column === 'A' && position > 0 && position < 100
        ? [{ top: position, octave: row.pitchClass === 0 }] : [];
    });

    return {
      lines,
      pattern: preview.pattern,
      notes: preview.notes.map((note, index) => ({
        ...note,
        top: top(note.midi),
        color: getPitchByMidi(note.midi)?.hex,
        marked: preview.markedPairs?.some(pair => pair === index || pair + 1 === index),
      })),
    };
  }
</script>

<div class="lesson-preview" class:is-game={isGame}>
  <div class="lesson-info">
    <p>{lesson.body}</p>
    <dl>
      <div>
        <dt>Status</dt>
        <dd class:completed={progress?.completed}>{status}</dd>
      </div>
      <div>
        <dt>Last attempted</dt>
        <dd>
          {#if lastAttemptedAt !== null}
            <time datetime={new Date(lastAttemptedAt).toISOString()}>{dateFormat.format(lastAttemptedAt)}</time>
          {:else}
            {progress?.completed ? 'No date recorded' : 'Never'}
          {/if}
        </dd>
      </div>
    </dl>
    <a class="open-lesson" href={lessonHref(lesson.code)}>{isGame ? 'Practice' : progress?.completed ? 'Review lesson' : 'Open lesson'}</a>
  </div>

  {#if !isGame}
    <div class="segment-overview">
      <h3>Lesson segments</h3>
      <ol>
        {#each segments as section (section.id)}
          {@const snapshot = makeSnapshot(section)}
          <li>
            <a class="segment-link" href={lessonHref(lesson.code, section.id)}>
              {#if snapshot}
                <div class="snapshot" aria-hidden="true">
                  <div class="pitch-grid">
                    {#each snapshot.lines as line}
                      <span class="pitch-line" class:octave-line={line.octave} style:top={`${line.top}%`}></span>
                    {/each}
                    {#each snapshot.notes as note}
                      <span
                        class="pitch-note"
                        class:marked={note.marked}
                        class:melody-note={note.width !== undefined}
                        style:top={`${note.top}%`}
                        style:left={`${note.x}%`}
                        style:background-color={note.color}
                        style:width={note.width ? `${note.width}%` : undefined}
                      >{note.label ?? ''}</span>
                    {/each}
                  </div>
                  {#if snapshot.pattern}
                    <div class="interval-pattern">{#each snapshot.pattern as distance}<span>+{distance}</span>{/each}</div>
                  {/if}
                </div>
              {/if}
              <span class="segment-caption">
                <span class="segment-code">{section.code}</span>
                {section.label}
                <span class="accessible-description">. {section.description}</span>
              </span>
            </a>
          </li>
        {/each}
      </ol>
    </div>
  {/if}
</div>

<style>
  .lesson-preview.is-game { grid-template-columns: minmax(0, 1fr); }

  .lesson-preview {
    display: grid;
    grid-template-columns: minmax(10rem, 0.9fr) minmax(0, 2fr);
    gap: 1.1rem;
    padding: 1rem;
    margin-top: 0.45rem;
    border: 1px solid rgba(47, 141, 131, 0.24);
    border-radius: 16px;
    background: #fcfbf7;
  }

  h3 {
    margin: 0 0 0.65rem;
    font-size: 1rem;
    line-height: 1.25;
  }

  .lesson-info p {
    margin: 0;
    color: var(--amt-muted);
    font-size: 0.9rem;
    line-height: 1.45;
  }

  dl {
    display: grid;
    gap: 0.65rem;
    margin: 1rem 0;
  }

  dt {
    font-size: 0.78rem;
    color: var(--amt-muted);
  }

  dd {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 700;
  }

  .completed {
    color: #24733d;
  }

  .open-lesson {
    display: inline-flex;
    padding: 0.55rem 0.85rem;
    border-radius: 9px;
    background: #27665e;
    color: white;
    font-weight: 700;
    text-decoration: none;
  }

  .open-lesson:hover {
    background: #204f49;
  }

  ol {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.25rem), 1fr));
    gap: 0.55rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    min-width: 0;
  }

  .segment-link {
    display: block;
    height: 100%;
    color: inherit;
    text-decoration: none;
    border: 1px solid #e0e8e2;
    border-radius: 10px;
    background: white;
  }

  .segment-link:hover,
  .segment-link:focus-visible {
    border-color: var(--amt-accent-teal);
    background: #f0f8f4;
  }

  .segment-link:hover .segment-caption,
  .segment-link:focus-visible .segment-caption {
    text-decoration: underline;
  }

  .snapshot {
    display: flex;
    flex-direction: column;
    height: 4.5rem;
    overflow: hidden;
    border-radius: 9px 9px 0 0;
    background: #f2f6f3;
    border-bottom: 1px solid #e0e8e2;
  }

  .pitch-grid {
    position: relative;
    flex: 1;
    margin: 0 5%;
    background-image: repeating-linear-gradient(to right, #66776c1a 0 1px, transparent 1px 12.5%);
  }

  .pitch-line {
    position: absolute;
    inset-inline: 0;
    border-top: 1px solid #66776c44;
  }

  .octave-line {
    border-color: #985c515c;
  }

  .pitch-note {
    position: absolute;
    display: grid;
    place-items: center;
    transform: translate(-50%, -50%);
    min-width: 0.48rem;
    height: 0.48rem;
    padding: 0 0.1rem;
    border: 1px solid #35463cb0;
    border-radius: 100px;
    background: #8bb1a4;
    color: #202620;
    font-size: 0.55rem;
    font-weight: 800;
    line-height: 1;
    white-space: nowrap;
  }

  .pitch-note:not(:empty) {
    height: 0.75rem;
  }

  .pitch-note.marked {
    outline: 1px solid #2b655b;
    outline-offset: 1px;
  }

  .pitch-note.melody-note {
    min-width: 0;
    padding: 0;
    height: 0.33rem;
  }

  .interval-pattern {
    display: flex;
    justify-content: space-evenly;
    padding: 0.08rem 0.12rem;
    background: #e0ebe4;
    color: #244b43;
    font-size: 0.55rem;
    font-weight: 700;
  }

  .segment-caption {
    display: block;
    padding: 0.42rem 0.48rem;
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .segment-code {
    display: block;
    margin-bottom: 0.12rem;
    color: var(--amt-muted);
    font-size: 0.68rem;
  }

  .accessible-description {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @container (max-width: 640px) {
    .lesson-preview {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

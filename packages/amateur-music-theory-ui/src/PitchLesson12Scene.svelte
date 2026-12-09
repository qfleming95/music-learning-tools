<script lang="ts">
  import PitchLesson12Section from './PitchLesson12Section.svelte';
  import PitchLesson112HighLow from './PitchLesson112HighLow.svelte';
  import introScore from './lesson-assets/SN-score-December8.json';
  import { namingPitchesMusicalIntro, type LessonDefinition } from './lessons';

  type Props = {
    lesson: LessonDefinition;
    currentStep?: number;
    isPlaying?: boolean;
    volume?: number;
    onMusicalIntroComplete?: () => void;
    onSectionComplete?: () => void;
    onLessonComplete?: () => void;
  };

  let {
    lesson,
    currentStep = 1,
    isPlaying = true,
    volume = 72,
    onMusicalIntroComplete,
    onSectionComplete,
    onLessonComplete,
  }: Props = $props();

  const currentSection = $derived(lesson.sections[currentStep - 1] ?? lesson.sections[0]);
  const isFinalSection = $derived(currentStep === lesson.sections.length);
  const sectionKey = $derived(
    lesson.code === '1.3' || ['letter-names', 'letter-cycle', 'name-octaves', 'octaves', 'octave-numbers'].includes(currentSection.id)
      ? 'pitch-name-sequence' : `${currentStep}-${currentSection.code}`,
  );
</script>

{#if currentStep === 0}
  <PitchLesson112HighLow
    section={namingPitchesMusicalIntro}
    phase="musical-intro"
    score={introScore.data}
    visibleScoreMeasures={3}
    scorePitchPadding={2}
    introGreeting="Welcome back"
    {isPlaying}
    {volume}
    {onMusicalIntroComplete}
  />
{:else if currentSection}
  {#key sectionKey}
    <PitchLesson12Section
      section={currentSection}
      {isPlaying}
      {volume}
      onComplete={isFinalSection ? onLessonComplete : onSectionComplete}
    />
  {/key}
{/if}

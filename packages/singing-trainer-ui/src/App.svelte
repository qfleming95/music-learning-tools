<script lang="ts">
  /**
   * App Component
   *
   * Main application layout for the Singing Trainer.
   */
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import SolfegeRows from './lib/components/SolfegeRows.svelte';
  import { AMAZING_GRACE_PRACTICE, BICINIA_PRACTICE, type VoicePracticeExercise } from '@mlt/singing-trainer-core/services/faberPractice.js';
  import type { SolfegeExercise } from './lib/solfegeExercises.js';
  import {
    SingingCanvas,
    MicInputSelector,
    SpeakingPitchPanel,
    UserSettingsControls,
    DroneControls,
    ExerciseControls,
    OverdubBuilderToolbar,
    ExerciseBuilderToolbar,
    ConstructionZoneModal,
  } from './lib/components/index.js';
  import { ResultsModal } from './lib/components/feedback/index.js';
  import { ExerciseChooserModal } from './lib/components/chooser/index.js';
  import { chooserState } from '@mlt/singing-trainer-core/stores/chooserState.svelte.js';
  import { overdubExerciseState } from '@mlt/singing-trainer-core/stores/overdubExerciseState.svelte.js';
  import { CalibrationWizard } from './lib/calibration/index.js';
  import { handoffState } from '@mlt/singing-trainer-core/stores/handoffState.svelte.js';
  import { appState } from '@mlt/singing-trainer-core/stores/appState.svelte.js';
  import { preferencesStore } from '@mlt/singing-trainer-core/stores/preferencesStore.svelte.js';
  import { highwayState } from '@mlt/singing-trainer-core/stores/highwayState.svelte.js';
  import { ultrastarState } from '@mlt/singing-trainer-core/stores/ultrastarState.svelte.js';
  import { resultsState } from '@mlt/singing-trainer-core/stores/resultsState.svelte.js';
  import { exerciseState } from '@mlt/singing-trainer-core/stores/exerciseState.svelte.js';
  import { overdubState } from '@mlt/singing-trainer-core/stores/overdubState.svelte.js';
  import { startDetection, stopDetection } from '@mlt/singing-trainer-core/services/pitchDetection.js';
  import { stopDrone } from '@mlt/singing-trainer-core/services/droneAudio.js';
  import { AudioPreview } from '@mlt/singing-trainer-core/services/audioPreview.js';
  import { getKeyboardDegreePitch } from '@mlt/singing-trainer-core/services/keyboardShortcuts.js';
  import { ensureLessonTemplatesRegistered } from './lib/lessonTemplates.js';
  import settingsIconUrl from './lib/assets/settings-icon.svg?url';

  const hubHref = import.meta.env.BASE_URL;

  // Calibration wizard state
  let showCalibrationWizard = $state(false);
  let calibrationTrigger: HTMLElement | null = null;
  type ColorTheme = 'light' | 'dark';
  const THEME_STORAGE_KEY = 'mlt-singing-trainer-theme';

  let showSettings = $state(false);
  let sidebarCollapsed = $state(false);
  let showLanding = $state(false);
  const sidebarHidden = $derived(showLanding || sidebarCollapsed);
  let solfegeExercise = $state<SolfegeExercise | VoicePracticeExercise | null>(null);
  let lessonOpen = $state(false);
  const hasOpenActivity = $derived(lessonOpen || solfegeExercise !== null || overdubExerciseState.state.isActive);
  const usesExerciseLegend = $derived(solfegeExercise !== null
    || (overdubExerciseState.state.isActive && overdubExerciseState.state.template?.category === 'bicinia'));
  const canOpenSolfegeRows = $derived(
    !exerciseState.state.isActive && !overdubExerciseState.state.isActive
      && !highwayState.state.isPlaying
  );
  let theme = $state<ColorTheme>('light');
  let shortcutHighlightMidis = $state<number[]>([]);

  const activeDegreeShortcuts = new Map<string, { rowMidi: number; preview: AudioPreview }>();
  let shortcutDronePreview: AudioPreview | null = null;
  let shortcutSpaceHeld = false;

  let landingButton: HTMLButtonElement | undefined = $state();
  let sidebarToggle: HTMLButtonElement | undefined = $state();
  let microphoneStartId = 0;

  async function startMicrophone(): Promise<void> {
    const startId = ++microphoneStartId;
    try {
      await startDetection();
      if (startId !== microphoneStartId) return;
      appState.setDetecting(true);
    } catch (error) {
      if (startId !== microphoneStartId) return;
      appState.setDetecting(false);
      console.warn('[App] Could not start mic detection; use Start in Input to retry.', error);
    }
  }

  function enterTrainer(): void {
    if (!showLanding) return;
    showLanding = false;
    void startMicrophone();
  }

  async function handleChooserClose(): Promise<void> {
    if (!showLanding) return;
    enterTrainer();
    await tick();
    if (!hasOpenActivity) focusSidebarNavigation();
  }

  function focusSidebarNavigation(): void {
    (sidebarCollapsed ? sidebarToggle : landingButton)?.focus();
  }

  // Exercise Controls component reference
  let exerciseControlsRef: {
    handleLessonStart: (lessonId: string, settings: Record<string, number | boolean>) => void;
    handleExerciseStart: (exerciseId: string, settings: Record<string, number | boolean>) => void;
    handleLessonClose: () => void;
  } | undefined;

  function closeCurrentActivity() {
    solfegeExercise = null;
    if (lessonOpen) exerciseControlsRef?.handleLessonClose();
    if (overdubExerciseState.state.isActive) {
      void overdubState.stopAndRedoCurrentTake();
      overdubExerciseState.reset();
      void overdubState.stopCompositePlayback();
      appState.setUseDegrees(false);
    }
  }

  function showLandingChooser(): void {
    ensureLessonTemplatesRegistered();
    showLanding = true;
    chooserState.show();
  }

  $effect(() => {
    if (showLanding && appState.state.drone.isPlaying) untrack(stopDrone);
  });

  function returnToLanding(): void {
    closeCurrentActivity();
    releaseAllShortcuts();
    microphoneStartId += 1;
    stopDetection();
    appState.setDetecting(false);
    stopDrone();
    showLandingChooser();
  }

  function openCalibrationWizard() {
    calibrationTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    showCalibrationWizard = true;
  }

  async function closeCalibrationWizard(): Promise<void> {
    const trigger = calibrationTrigger;
    calibrationTrigger = null;
    showCalibrationWizard = false;
    await tick();
    trigger?.focus();
  }

  // Reactive state for Ultrastar
  const showOverdubBuilderToolbar = $derived(
    overdubExerciseState.state.isActive
      && overdubExerciseState.state.template?.category === 'workshop'
  );
  const showExerciseBuilderToolbar = $derived(
    overdubExerciseState.state.isActive
      && overdubExerciseState.isStandaloneExercise
  );

  $effect(() => {
    void preferencesStore.speakingPitchMidi;
    void overdubExerciseState.state.exerciseId;
    untrack(() => overdubExerciseState.syncSpeakingPitch());
  });

  // Register performance complete callbacks
  $effect(() => {
    // Register highway completion callback
    const unsubscribe = highwayState.onPerformanceComplete((results) => {
      // Check if this is an Ultrastar song
      if (ultrastarState.state.isActive && ultrastarState.state.isPlaying) {
        const summary = resultsState.calculateSummary(
          results,
          ultrastarState.state.targetNotes
        );
        resultsState.show(summary, {
          title: ultrastarState.title,
          artist: ultrastarState.artist,
          source: 'ultrastar',
        });
        ultrastarState.setPlaying(false);
      }
      // Exercises handle their own results display
    });

    return unsubscribe;
  });

  // Handle results modal retry
  function handleResultsRetry() {
    if (resultsState.state.source === 'ultrastar') {
      // Restart Ultrastar song
      highwayState.reset();
      highwayState.setTargetNotes(ultrastarState.state.targetNotes);
      appState.setVisualizationMode('highway');
    } else if (resultsState.state.source === 'exercise') {
      // Reset highway and request restart - ExerciseControls will auto-start
      highwayState.reset();
      exerciseState.reset();
      exerciseState.requestRestart();
    }
  }

  // Handle results modal close
  function handleResultsClose() {
    // Clear highway and reset to clean state
    highwayState.reset();
    if (resultsState.state.source === 'exercise') {
      exerciseState.reset();
    }
  }

  function handleThemeChange(nextTheme: ColorTheme): void {
    theme = nextTheme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Storage may be unavailable; the selected theme still applies for this session.
    }
  }

  function getSpeakingPitchMidi(): number {
    return Math.round(preferencesStore.speakingPitchMidi ?? 60);
  }

  function updateShortcutHighlights(): void {
    const midis = [...activeDegreeShortcuts.values()].map(({ rowMidi }) => rowMidi);
    if (shortcutSpaceHeld) midis.push(getSpeakingPitchMidi());
    shortcutHighlightMidis = [...new Set(midis)];
  }

  function isShortcutBlocked(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey) return true;
    const target = event.target;
    if (target instanceof Element) {
      const input = target.closest('input');
      if (input && (input as HTMLInputElement).type !== 'range') return true;
      if (target.closest('textarea, select, [contenteditable="true"]')) return true;
    }
    return document.querySelector('[aria-modal="true"], dialog[open]') !== null;
  }

  function releaseControlFocus(): void {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement
      && active.matches('button, a, input[type="range"], [role="button"], [role="slider"]')
    ) {
      active.blur();
    }
  }

  function handleShortcutKeydown(event: KeyboardEvent): void {
    if (event.code === 'Space') {
      if (shortcutSpaceHeld) {
        event.preventDefault();
        return;
      }
      if (event.repeat || isShortcutBlocked(event)) return;

      event.preventDefault();
      releaseControlFocus();
      shortcutSpaceHeld = true;
      updateShortcutHighlights();
      const preview = new AudioPreview();
      shortcutDronePreview = preview;
      void preview.startSustainedDrone(appState.state.drone.engine, getSpeakingPitchMidi())
        .catch((error) => console.warn('[SingingTrainer] Could not start shortcut drone.', error));
      return;
    }

    const existing = activeDegreeShortcuts.get(event.code);
    if (existing) {
      event.preventDefault();
      return;
    }
    if (event.repeat || isShortcutBlocked(event)) return;

    const pitch = getKeyboardDegreePitch(
      event.code,
      getSpeakingPitchMidi(),
      appState.state.pitchTuningMode,
    );
    if (!pitch) return;

    event.preventDefault();
    releaseControlFocus();
    const preview = new AudioPreview();
    activeDegreeShortcuts.set(event.code, { rowMidi: pitch.rowMidi, preview });
    updateShortcutHighlights();
    void preview.startSustainedTriangle(pitch.playbackMidi)
      .catch((error) => console.warn('[SingingTrainer] Could not start shortcut pitch.', error));
  }

  function handleShortcutKeyup(event: KeyboardEvent): void {
    if (event.code === 'Space' && shortcutSpaceHeld) {
      event.preventDefault();
      shortcutSpaceHeld = false;
      shortcutDronePreview?.release();
      shortcutDronePreview = null;
      updateShortcutHighlights();
      return;
    }

    const active = activeDegreeShortcuts.get(event.code);
    if (!active) return;
    event.preventDefault();
    active.preview.release();
    activeDegreeShortcuts.delete(event.code);
    updateShortcutHighlights();
  }

  function releaseAllShortcuts(): void {
    shortcutSpaceHeld = false;
    shortcutDronePreview?.release();
    shortcutDronePreview = null;
    for (const { preview } of activeDegreeShortcuts.values()) preview.release();
    activeDegreeShortcuts.clear();
    updateShortcutHighlights();
  }

  function handleShortcutVisibilityChange(): void {
    if (document.hidden) releaseAllShortcuts();
  }

  // Check for handoff on mount
  onMount(async () => {
    try {
      theme = localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      theme = 'light';
    }

    const wasHandoff = await handoffState.checkAndConsumeHandoff();

    const speakingPitchMidi = preferencesStore.speakingPitchMidi ?? 60;
    const range = wasHandoff ? handoffState.suggestedPitchRange : null;
    appState.setCenterGridOnSpeakingPitch(!range);
    appState.setYAxisRange(range ?? {
      minMidi: Math.max(21, speakingPitchMidi - 18),
      maxMidi: Math.min(108, speakingPitchMidi + 20),
    });
    appState.setCenterColorsOnSpeakingPitch(true);
    if (!wasHandoff) showLandingChooser();
  });

  // Clean up on unmount
  onDestroy(() => {
    microphoneStartId += 1;
    if (showLanding) {
      chooserState.hide();
      chooserState.resetSelection();
    }
    releaseAllShortcuts();
    stopDetection();
    void overdubState.dispose();
  });

  // Reactive state
  const hasImportedSnapshot = $derived(handoffState.state.hasImportedSnapshot);
  const transposition = $derived(handoffState.state.transpositionSemitones);
  const handoffError = $derived(handoffState.state.error);

  let practicingImport = $state(false);
  function toggleImportedPractice() {
    if (practicingImport) {
      highwayState.stop();
      practicingImport = false;
      return;
    }
    void startMicrophone();
    const ms = 30000 / handoffState.tempo;
    const targets = handoffState.voices.flatMap(voice => voice.notes.map(note => ({
      voiceId: voice.voiceId,
      color: voice.color,
      midi: handoffState.getTransposedMidi(note.midiPitch),
      startTimeMs: ms * note.startMicrobeatCol,
      durationMs: ms * (note.durationMicrobeats ?? (note.endMicrobeatCol - note.startMicrobeatCol + 1)),
    }))).sort((a, b) => a.startTimeMs - b.startTimeMs);
    highwayState.reset();
    highwayState.setTargetNotes(targets);
    appState.setVisualizationMode('highway');
    highwayState.start();
    practicingImport = true;
  }

  $effect(() => {
    if (!practicingImport) return;
    if (hasOpenActivity || showLanding) {
      practicingImport = false;
      return;
    }
    if (highwayState.state.currentTimeMs > highwayState.state.timelineContentDurationMs + 200) {
      practicingImport = false;
      untrack(() => highwayState.stop());
    }
  });

  function handleBringBack() {
    handoffState.bringBackToStudentNotation();
  }

  function handleTransposeUp() {
    handoffState.transposeUp();
    if (handoffState.suggestedPitchRange) appState.setYAxisRange(handoffState.suggestedPitchRange);
  }

  function handleTransposeDown() {
    handoffState.transposeDown();
    if (handoffState.suggestedPitchRange) appState.setYAxisRange(handoffState.suggestedPitchRange);
  }

  /**
   * Handle starting a lesson from the chooser modal
   */
  function handleLessonStart(lessonId: string, settings: Record<string, number | boolean>) {
    enterTrainer();
    closeCurrentActivity();
    exerciseControlsRef?.handleLessonStart(lessonId, settings);
  }

  /**
   * Handle starting an exercise from the exercise chooser modal
   */
  function handleExerciseStart(exerciseId: string, settings: Record<string, number | boolean>) {
    enterTrainer();
    closeCurrentActivity();
    const bicinium = BICINIA_PRACTICE.find(exercise => exercise.id === exerciseId);
    if (bicinium) {
      solfegeExercise = bicinium;
      return;
    }
    if (exerciseId === AMAZING_GRACE_PRACTICE.id) {
      solfegeExercise = {
        ...AMAZING_GRACE_PRACTICE,
        tempo: typeof settings.tempo === 'number' ? settings.tempo : AMAZING_GRACE_PRACTICE.tempo,
        waitForInput: typeof settings.waitForInput === 'boolean' ? settings.waitForInput : AMAZING_GRACE_PRACTICE.waitForInput,
      };
      return;
    }
    exerciseControlsRef?.handleExerciseStart(exerciseId, settings);
  }

  /**
   * Load recording exercises selected in the shared chooser.
   */
  function handleWorkshopStart(exerciseId: string, settings: Record<string, number | boolean>) {
    enterTrainer();
    closeCurrentActivity();
    ensureLessonTemplatesRegistered();
    overdubExerciseState.loadExercise(exerciseId, settings);
  }
</script>

<svelte:window
  onkeydown={handleShortcutKeydown}
  onkeyup={handleShortcutKeyup}
  onblur={releaseAllShortcuts}
/>
<svelte:document onvisibilitychange={handleShortcutVisibilityChange} />

<div class="app singing-trainer-app" data-theme={theme}>
  {#if handoffError}
    <div class="error-banner">
      {handoffError}
    </div>
  {/if}

  <main class="main" inert={showLanding || showCalibrationWizard}>
    <aside class="sidebar sidebar--left" class:sidebar--collapsed={sidebarHidden}>
      <div class="sidebar-header">
        <div class="sidebar-title-row">
          <div class="sidebar-nav-actions">
            <button bind:this={landingButton} class="header-icon-control" type="button" aria-label="Return to Singing Trainer landing page"
              title="Return to landing page" onclick={returnToLanding}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 21h18M6 21V5l9-2v18M15 5h3v16M11.5 12h.5" />
              </svg>
            </button>
            <button
              class="header-icon-control"
              type="button"
              aria-label="Open settings"
              aria-haspopup="dialog"
              aria-expanded={showSettings}
              aria-controls="settings-menu"
              title="Settings"
              onclick={() => (showSettings = true)}
            >
              <span
                class="header-icon"
                aria-hidden="true"
                style={`--header-icon-url: url("${settingsIconUrl}")`}
              ></span>
            </button>
          </div>
          <h1 class="sidebar-title">Singing Trainer</h1>
          <button
            bind:this={sidebarToggle}
            class="header-icon-control sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            title={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            aria-expanded={!sidebarHidden}
            aria-controls="singing-trainer-sidebar-content"
            onclick={() => (sidebarCollapsed = !sidebarCollapsed)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d={sidebarCollapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
            </svg>
          </button>
        </div>
      </div>
      <div id="singing-trainer-sidebar-content" class="sidebar-content" hidden={sidebarHidden}>
        <section class="sidebar-settings-panels" aria-label="Singing Trainer controls">
          <section class="sidebar-settings-panel" aria-label="Microphone input">
            <MicInputSelector />
          </section>

          <SpeakingPitchPanel onCalibrate={openCalibrationWizard} showZoom={!hasOpenActivity} />

          <section class="sidebar-settings-panel" aria-labelledby="drone-controls-title">
            <h2 id="drone-controls-title" class="sidebar-settings-title">Drone Controls</h2>
            <DroneControls />
          </section>

          <UserSettingsControls showPitchLabelOptions={!usesExerciseLegend} />
        </section>

        {#if hasImportedSnapshot}
          <div class="handoff-controls">
            <div class="transposition-control">
              <button class="transpose-btn" disabled={practicingImport} onclick={handleTransposeDown} title="Transpose down">-</button>
              <span class="transposition-label">
                {transposition >= 0 ? '+' : ''}{transposition}
              </span>
              <button class="transpose-btn" disabled={practicingImport} onclick={handleTransposeUp} title="Transpose up">+</button>
            </div>
            <button class="bring-back-btn" disabled={hasOpenActivity} onclick={toggleImportedPractice}>
              {practicingImport ? 'Stop practice' : 'Practice imported score'}
            </button>
            <button class="bring-back-btn" onclick={handleBringBack}>
              Bring Back to Student Notation
            </button>
          </div>
        {/if}

        <section aria-label="Exercise controls">
          <ExerciseControls bind:this={exerciseControlsRef} bind:lessonOpen />
        </section>

      {#if hasImportedSnapshot}
        <div class="control-group">
          <h3 class="control-group-title">Imported Material</h3>
          <div class="import-info">
            <span class="import-label">Voices:</span>
            <span class="import-value">{handoffState.voices.length}</span>
          </div>
          <div class="import-info">
            <span class="import-label">Tempo:</span>
            <span class="import-value">{handoffState.tempo} BPM</span>
          </div>
          {#if handoffState.timeGrid}
            <div class="import-info">
              <span class="import-label">Microbeats:</span>
              <span class="import-value">{handoffState.timeGrid.microbeatCount}</span>
            </div>
          {/if}
        </div>
      {/if}
      </div>
    </aside>

    <section class="canvas-area">
      {#if solfegeExercise}
        {#key solfegeExercise.id}
          <SolfegeRows
            exercise={solfegeExercise}
            {shortcutHighlightMidis}
          />
        {/key}
      {:else}
      <ExerciseBuilderToolbar visible={showExerciseBuilderToolbar} />
      <OverdubBuilderToolbar visible={showOverdubBuilderToolbar} />
      <div class="canvas-main">
        <SingingCanvas {theme} {shortcutHighlightMidis} landingPreview={showLanding} />
      </div>
      {/if}
    </section>
  </main>

  <!-- Avatar mount point for lesson instructions -->
  <div id="lesson-avatar-mount" class="avatar-mount"></div>

  <ExerciseChooserModal
    landing={showLanding}
    homeHref={hubHref}
    suspended={showCalibrationWizard}
    oncalibrate={openCalibrationWizard}
    onclose={handleChooserClose}
    onstart={handleLessonStart}
    onexercisestart={handleExerciseStart}
    onworkshopstart={handleWorkshopStart}
    canStartSolfege={canOpenSolfegeRows || hasOpenActivity}
    onsolfegestart={(exercise) => {
      if (!canOpenSolfegeRows && !hasOpenActivity) return;
      enterTrainer();
      closeCurrentActivity();
      solfegeExercise = exercise;
    }}
  />

  <!-- Results Modal -->
  <ResultsModal onRetry={handleResultsRetry} onClose={handleResultsClose} />

  <!-- Calibration Wizard Modal -->
  {#if showCalibrationWizard}
    <CalibrationWizard
      onComplete={closeCalibrationWizard}
      onCancel={closeCalibrationWizard}
    />
  {/if}

  <ConstructionZoneModal
    open={showSettings}
    {theme}
    onClose={() => (showSettings = false)}
    onThemeChange={handleThemeChange}
  />
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
    color: var(--color-text);
    background: var(--color-bg);
  }

  .main {
    display: flex;
    flex: 1;
    overflow: hidden;
  }

  .sidebar {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    padding: var(--spacing-sm) var(--spacing-lg) var(--spacing-lg);
    background-color: var(--color-bg-light);
    border-right: 1px solid var(--color-border);
    min-width: 260px;
    max-width: 300px;
    overflow-y: auto; /* Allow vertical scrolling */
  }

  .sidebar-header {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
  }

  .sidebar-content {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    min-width: 0;
  }

  .sidebar-content[hidden] {
    display: none;
  }

  .sidebar.sidebar--collapsed {
    flex: 0 0 auto;
    width: auto;
    min-width: 0;
    max-width: none;
    padding: var(--spacing-sm);
  }

  .sidebar--collapsed .sidebar-nav-actions,
  .sidebar--collapsed .sidebar-title {
    display: none;
  }

  .header-icon-control.sidebar-toggle {
    margin-left: auto;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-sm);
  }

  .header-icon-control.sidebar-toggle:hover {
    color: var(--color-text);
    border-color: var(--color-secondary);
    background: var(--color-control);
  }

  .sidebar-toggle:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .sidebar-title-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    min-width: 0;
  }

  .sidebar-nav-actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex: 0 0 auto;
  }

  .sidebar-title {
    margin: 0;
    font-size: var(--font-size-xl);
    font-weight: 700;
    color: var(--color-text);
    line-height: 1.1;
  }

  .header-icon-control {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    flex: 0 0 auto;
    padding: 0;
    border-radius: 999px;
    color: var(--color-text);
    background: var(--color-panel);
    border: 1px solid var(--color-border);
    cursor: pointer;
    appearance: none;
    text-decoration: none;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .header-icon-control:hover,
  .header-icon-control[aria-controls='settings-menu'][aria-expanded='true'] {
    color: #fff;
    border-color: rgba(95, 149, 255, 0.65);
    background: rgba(95, 149, 255, 0.18);
  }

  .header-icon {
    width: var(--font-size-xl);
    height: var(--font-size-xl);
    display: block;
    background-color: currentColor;
    -webkit-mask-image: var(--header-icon-url);
    -webkit-mask-repeat: no-repeat;
    -webkit-mask-position: center;
    -webkit-mask-size: contain;
    mask-image: var(--header-icon-url);
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .control-group {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-md);
  }

  .control-group-title {
    font-size: var(--font-size-sm);
    font-weight: 600;
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin: 0;
  }

  .canvas-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
    padding: 12px;
    overflow: hidden;
    min-width: 0;
    min-height: 0;
  }

  .sidebar-settings-panels {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    width: 100%;
  }

  .sidebar-settings-panel {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
    width: 100%;
    min-width: 0;
    padding: 8px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-panel);
    box-shadow: var(--shadow-sm);
  }

  .sidebar-settings-title {
    margin: 0;
    color: var(--color-text);
    font-size: var(--font-size-sm);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    text-align: center;
  }

  .canvas-main {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
  }

  /* Handoff controls */
  .handoff-controls {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--spacing-sm);
  }

  .transposition-control {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
    background-color: var(--color-bg);
    border-radius: var(--radius-md);
    padding: var(--spacing-xs) var(--spacing-sm);
  }

  .transpose-btn {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg-light);
    color: var(--color-text);
    font-size: var(--font-size-lg);
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.15s ease;
  }

  .transpose-btn:hover {
    background-color: var(--color-primary);
    color: white;
  }

  .transposition-label {
    font-size: var(--font-size-sm);
    font-weight: 600;
    color: var(--color-text);
    min-width: 32px;
    text-align: center;
  }

  .bring-back-btn {
    padding: var(--spacing-sm) var(--spacing-md);
    border: none;
    border-radius: var(--radius-md);
    background-color: var(--color-primary);
    color: white;
    font-size: var(--font-size-sm);
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.15s ease;
    width: 100%;
  }

  .bring-back-btn:hover {
    background-color: var(--color-primary-dark, #4a7bc8);
  }

  /* Error banner */
  .error-banner {
    background-color: var(--color-error, #dc3545);
    color: white;
    padding: var(--spacing-sm) var(--spacing-lg);
    text-align: center;
    font-size: var(--font-size-sm);
  }

  /* Import info */
  .import-info {
    display: flex;
    justify-content: space-between;
    font-size: var(--font-size-sm);
    padding: var(--spacing-xs) 0;
  }

  .import-label {
    color: var(--color-text-muted);
  }

  .import-value {
    color: var(--color-text);
    font-weight: 600;
  }

  @media (max-width: 900px) {
    .main {
      flex-direction: column;
    }

    .canvas-area {
      order: 1;
      padding: var(--spacing-md);
      min-height: 300px;
    }

    .sidebar {
      order: 2;
      width: 100%;
      max-width: none;
      min-width: 0;
      border-right: none;
      border-top: 1px solid var(--color-border);
      padding: var(--spacing-xs) var(--spacing-md) var(--spacing-md);
      max-height: 40vh;
    }

    .sidebar.sidebar--collapsed {
      width: 100%;
    }

    .sidebar-toggle svg {
      transform: rotate(-90deg);
    }
  }

  @media (max-width: 600px) {
    .canvas-area {
      padding: var(--spacing-sm);
    }

    .sidebar {
      max-height: 50vh;
    }
  }

  /* Avatar mount point for lesson instructions */
  .avatar-mount {
    position: fixed;
    bottom: 20px;
    left: calc(33vw - 90px);
    width: 180px;
    height: 180px;
    z-index: 1000;
    pointer-events: none;
  }

  @media (max-width: 900px) {
    .avatar-mount {
      left: 20px;
      bottom: 20px;
      width: 120px;
      height: 120px;
    }
  }
</style>

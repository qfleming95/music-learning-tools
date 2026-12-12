/**
 * State Store Factory
 *
 * Event-emitter based state store for the notation engine.
 * This provides a clean, framework-agnostic state management system
 * that can be used both as a singleton (for backward compatibility)
 * and as factory-created instances (for the engine package).
 *
 * Key features:
 * - Event-based reactivity (on/emit/off pattern)
 * - Action methods bound to state
 * - Optional localStorage persistence
 * - Undo/redo history
 * - No DOM dependencies (storage adapter is injectable)
 */

import type { AppState, Store, TimbreState, HistoryEntry, SixteenthStampPlacement, TonicSignGroups } from '@mlt/types';
import { fullRowData } from './pitchData.js';
import { getInitialState } from './initialState.js';
import { createNoteActions, type NoteActionCallbacks } from './actions/noteActions.js';
import { createSixteenthStampActions, type SixteenthStampActionCallbacks } from './actions/sixteenthStampActions.js';
import { createTripletStampActions, type TripletStampActionCallbacks } from './actions/tripletStampActions.js';
import { createSixteenthThreeStampActions, type SixteenthThreeStampActionCallbacks } from './actions/sixteenthThreeStampActions.js';
import { createRhythmActions, type RhythmActionCallbacks } from './actions/rhythmActions.js';

// Event callback type
export type EventCallback<T = unknown> = (data?: T) => void;

// Unsubscribe function
export type Unsubscribe = () => void;

/**
 * Storage adapter interface for persistence
 * This allows injecting localStorage, sessionStorage, or a mock for testing
 */
export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Configuration for store creation
 */
export interface StoreConfig {
  /** Storage key for persistence */
  storageKey?: string;
  /** Storage adapter (defaults to no persistence) */
  storage?: StorageAdapter;
  /** Initial state override */
  initialState?: Partial<AppState>;
  /** Callback when state should be reloaded (replaces window.location.reload) */
  onClearState?: () => void;
  /** Callbacks for note actions */
  noteActionCallbacks?: NoteActionCallbacks;
  /** Callbacks for sixteenth stamp actions */
  sixteenthStampActionCallbacks?: SixteenthStampActionCallbacks;
  /** Callbacks for triplet stamp actions */
  tripletStampActionCallbacks?: TripletStampActionCallbacks;
  /** Callbacks for three-sixteenth stamp actions */
  sixteenthThreeStampActionCallbacks?: SixteenthThreeStampActionCallbacks;
  /** Callbacks for rhythm actions */
  rhythmActionCallbacks?: RhythmActionCallbacks;
}

/**
 * Extended store instance with lifecycle methods
 */
export interface StoreInstance extends Store {
  setChannelVolume(color: string, volume: number): void;
  /** Whether this is a cold start (no persisted state) */
  isColdStart: boolean;
  /** Dispose of the store and clean up */
  dispose(): void;
  /** Unsubscribe from an event */
  off<T = unknown>(eventName: string, callback: EventCallback<T>): void;
  /** Save state to storage (if configured) */
  saveState(): void;
  transposeScore(semitones: number): boolean;
}

// Helper to safely restore timbres, ensuring coeffs/phases are Float32Array
function restoreTimbres(timbresSnapshot: Record<string, TimbreState>): Record<string, TimbreState> {
  const newTimbres = JSON.parse(JSON.stringify(timbresSnapshot));
  for (const color in newTimbres) {
    const timbre = newTimbres[color];
    if (timbre.coeffs && typeof timbre.coeffs === 'object' && !Array.isArray(timbre.coeffs)) {
      timbre.coeffs = new Float32Array(Object.values(timbre.coeffs));
    } else if (Array.isArray(timbre.coeffs)) {
      timbre.coeffs = new Float32Array(timbre.coeffs);
    }
    if (timbre.phases && typeof timbre.phases === 'object' && !Array.isArray(timbre.phases)) {
      timbre.phases = new Float32Array(Object.values(timbre.phases));
    } else if (Array.isArray(timbre.phases)) {
      timbre.phases = new Float32Array(timbre.phases);
    }
  }
  return newTimbres;
}

/**
 * Load state from storage
 */
const VALID_BOUNDARY_STYLES = new Set(['dashed', 'solid', 'anacrusis']);

const LEGACY_VOICE_COLORS: Record<string, string> = {
  '#4a90e2': '#44bcef',
  '#2d2d2d': '#d293e0',
  '#d66573': '#ee9561',
  '#68a03f': '#81c273'
};

function migrateVoiceColor(value: unknown): unknown {
  return typeof value === 'string' ? (LEGACY_VOICE_COLORS[value.toLowerCase()] ?? value) : value;
}

function migratePersistedVoiceColors(state: Record<string, unknown>): void {
  const selectedNote = state.selectedNote;
  if (selectedNote && typeof selectedNote === 'object' && !Array.isArray(selectedNote)) {
    const note = selectedNote as Record<string, unknown>;
    note.color = migrateVoiceColor(note.color);
  }

  [
    'placedNotes',
    'sixteenthStampPlacements',
    'tripletStampPlacements',
    'sixteenthThreeStampPlacements'
  ].forEach((collectionName) => {
    const collection = state[collectionName];
    if (!Array.isArray(collection)) {
      return;
    }
    collection.forEach((entry) => {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const coloredEntry = entry as Record<string, unknown>;
        coloredEntry.color = migrateVoiceColor(coloredEntry.color);
      }
    });
  });
}

function isValidMacrobeatGroupings(value: unknown): value is Array<2 | 3> {
  return Array.isArray(value)
    && value.length > 0
    && value.every((entry) => entry === 2 || entry === 3);
}

function isValidMacrobeatBoundaryStyles(
  value: unknown,
  groupingsLength: number
): value is Array<'dashed' | 'solid' | 'anacrusis'> {
  return Array.isArray(value)
    && value.length === Math.max(groupingsLength - 1, 0)
    && value.every((entry) => VALID_BOUNDARY_STYLES.has(entry));
}

function getUniqueTonicStartColumns(tonicSignGroups: unknown): number[] {
  if (!tonicSignGroups || typeof tonicSignGroups !== 'object' || Array.isArray(tonicSignGroups)) {
    return [];
  }

  const seen = new Set<string>();
  const columns: number[] = [];
  Object.values(tonicSignGroups as TonicSignGroups).forEach((group) => {
    if (!Array.isArray(group)) {
      return;
    }

    group.forEach((sign) => {
      const columnIndex = Number(sign?.columnIndex);
      if (!Number.isFinite(columnIndex)) {
        return;
      }

      const key = sign?.uuid
        ? `uuid:${sign.uuid}`
        : `column:${sign?.preMacrobeatIndex ?? ''}:${columnIndex}`;
      if (seen.has(key)) {
        return;
      }

      seen.add(key);
      columns.push(columnIndex);
    });
  });

  return columns.sort((a, b) => a - b);
}

function legacyCanvasColumnToTimeIndex(canvasColumn: number, tonicSignGroups: unknown): number {
  const tonicStartsBeforeColumn = getUniqueTonicStartColumns(tonicSignGroups)
    .filter(columnIndex => columnIndex < canvasColumn).length;
  return canvasColumn - (tonicStartsBeforeColumn * 2);
}

function normalizeSixteenthStampPlacements(
  value: unknown,
  tonicSignGroups: unknown
): SixteenthStampPlacement[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  return value
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object' && !Array.isArray(entry))
    .map((entry) => {
      const { startColumn, endColumn, ...rest } = entry;
      const currentStartTimeIndex = Number(entry.startTimeIndex);
      const legacyStartColumn = Number(startColumn);
      const startTimeIndex = Number.isFinite(currentStartTimeIndex)
        ? currentStartTimeIndex
        : (Number.isFinite(legacyStartColumn)
          ? legacyCanvasColumnToTimeIndex(legacyStartColumn, tonicSignGroups)
          : 0);

      void endColumn;
      return {
        ...rest,
        startTimeIndex
      } as SixteenthStampPlacement;
    });
}

function loadStateFromStorage(storage: StorageAdapter | undefined, storageKey: string): Partial<AppState> | undefined {
  if (!storage) return undefined;

  try {
    const serializedState = storage.getItem(storageKey);
    if (serializedState === null) {
      return undefined;
    }
    const parsedState = JSON.parse(serializedState);

    const groupings = parsedState.macrobeatGroupings;
    if (!isValidMacrobeatGroupings(groupings)) {
      storage.removeItem(storageKey);
      return undefined;
    }
    // Older time-signature edits duplicated the closing solid barline.
    const styles = parsedState.macrobeatBoundaryStyles;
    if (Array.isArray(styles)) {
      while (styles.length > groupings.length - 1) {
        const duplicate = styles.findIndex((style, i) => i > 0 && style === 'solid' && styles[i - 1] === 'solid');
        if (duplicate === -1) break;
        styles.splice(duplicate, 1);
      }
    }
    if (!isValidMacrobeatBoundaryStyles(parsedState.macrobeatBoundaryStyles, groupings.length)) {
      storage.removeItem(storageKey);
      return undefined;
    }

    // Remove timbres from persisted state - always use startup defaults.
    delete parsedState.timbres;
    migratePersistedVoiceColors(parsedState);
    // Circle-and-tail rendering is retired; migrate saved sessions to stadiums.
    parsedState.longNoteStyle = 'style2';

    // Validate pitch range
    if (parsedState.pitchRange) {
      const totalRows = fullRowData.length;
      const maxIndex = Math.max(0, totalRows - 1);
      const topIndex = Math.max(0, Math.min(maxIndex, parsedState.pitchRange.topIndex ?? 0));
      const bottomIndex = Math.max(topIndex, Math.min(maxIndex, parsedState.pitchRange.bottomIndex ?? maxIndex));
      parsedState.pitchRange = { topIndex, bottomIndex };
    }

    // Validate playhead mode
    if ('playheadMode' in parsedState) {
      const mode = parsedState.playheadMode;
      if (mode !== 'cursor' && mode !== 'microbeat' && mode !== 'macrobeat') {
        delete parsedState.playheadMode;
      }
    }

    // Ensure fullRowData is always complete
    parsedState.fullRowData = [...fullRowData];

    const normalizedSixteenthStamps = normalizeSixteenthStampPlacements(
      parsedState.sixteenthStampPlacements,
      parsedState.tonicSignGroups
    );
    if (normalizedSixteenthStamps) {
      parsedState.sixteenthStampPlacements = normalizedSixteenthStamps;
    }

    return parsedState;
  } catch {
    return undefined;
  }
}

/**
 * Save state to storage
 */
function saveStateToStorage(state: AppState, storage: StorageAdapter | undefined, storageKey: string): void {
  if (!storage) return;

  try {
    // NOTE: timbres are intentionally NOT persisted.
    // This ensures startup voice preset defaults are reapplied each session.
    // Users can change presets during a session, but they reset on reload
    const stateToPersist = JSON.parse(JSON.stringify({
      placedNotes: state.placedNotes,
      placedChords: state.placedChords,
      tonicSignGroups: state.tonicSignGroups,
      sixteenthStampPlacements: state.sixteenthStampPlacements,
      tripletStampPlacements: state.tripletStampPlacements,
      sixteenthThreeStampPlacements: state.sixteenthThreeStampPlacements,
      // timbres: state.timbres, // Removed - always use startup voice preset defaults
      macrobeatGroupings: state.macrobeatGroupings,
      macrobeatBoundaryStyles: state.macrobeatBoundaryStyles,
      appendedMeasureStart: state.appendedMeasureStart,
      hasAnacrusis: state.hasAnacrusis,
      baseMicrobeatPx: state.baseMicrobeatPx,
      tempoModulationMarkers: state.tempoModulationMarkers,
      tempo: state.tempo,
      activeChordIntervals: state.activeChordIntervals,
      selectedNote: state.selectedNote,
      annotations: state.annotations,
      pitchRange: state.pitchRange,
      degreeDisplayMode: state.degreeDisplayMode,
      showPitchLabels: state.showPitchLabels,
      showPitchOctaveLabels: state.showPitchOctaveLabels,
      showOctaveLabels: state.showOctaveLabels,
      longNoteStyle: state.longNoteStyle,
      playheadMode: state.playheadMode
    }));

    const serializedState = JSON.stringify(stateToPersist);
    storage.setItem(storageKey, serializedState);
  } catch {
    // Silently fail on storage errors
  }
}

function captureHistory(store: Store): HistoryEntry {
  const state = store.state;
  const snapshot: HistoryEntry = {
    notes: state.placedNotes,
    placedChords: state.placedChords,
    tonicSignGroups: state.tonicSignGroups,
    sixteenthStampPlacements: state.sixteenthStampPlacements,
    tripletStampPlacements: state.tripletStampPlacements,
    sixteenthThreeStampPlacements: state.sixteenthThreeStampPlacements,
    annotations: state.annotations,
    lassoSelection: state.lassoSelection,
    timbres: state.timbres,
    macrobeatGroupings: state.macrobeatGroupings,
    macrobeatBoundaryStyles: state.macrobeatBoundaryStyles,
    appendedMeasureStart: state.appendedMeasureStart,
    hasAnacrusis: state.hasAnacrusis,
    anacrusisCache: store._anacrusisCache,
    tempoModulationMarkers: state.tempoModulationMarkers
  };
  return JSON.parse(JSON.stringify(snapshot));
}

/**
 * Create a new store instance
 */
export function createStore(config: StoreConfig = {}): StoreInstance {
  const {
    storageKey = 'studentNotationState',
    storage,
    initialState: configInitialState,
    onClearState,
    noteActionCallbacks = {},
    sixteenthStampActionCallbacks = {},
    tripletStampActionCallbacks = {},
    sixteenthThreeStampActionCallbacks = {},
    rhythmActionCallbacks = {}
  } = config;

  // Event subscribers
  const subscribers: Record<string, EventCallback[]> = {};

  // Load persisted state
  const persistedState = loadStateFromStorage(storage, storageKey);
  const isColdStart = !persistedState;

  // Merge initial state
  const baseInitialState = getInitialState();
  const mergedState: AppState = {
    ...baseInitialState,
    ...persistedState,
    ...configInitialState
  } as AppState;

  // Create the store object with state and event methods
  const store: StoreInstance = {
    state: mergedState,
    isColdStart,

    on<T = unknown>(eventName: string, callback: EventCallback<T>): void {
      if (!subscribers[eventName]) {
        subscribers[eventName] = [];
      }
      subscribers[eventName].push(callback as EventCallback);
    },

    off<T = unknown>(eventName: string, callback: EventCallback<T>): void {
      if (subscribers[eventName]) {
        const index = subscribers[eventName].indexOf(callback as EventCallback);
        if (index > -1) {
          subscribers[eventName].splice(index, 1);
        }
      }
    },

    emit<T = unknown>(eventName: string, data?: T): void {
      if (subscribers[eventName]) {
        subscribers[eventName].forEach(callback => {
          try {
            callback(data);
          } catch (error) {
            console.error(`Error in listener for event "${eventName}"`, error);
          }
        });
      }
    },

    dispose(): void {
      // Clear all subscribers
      for (const key in subscribers) {
        delete subscribers[key];
      }
    },

    saveState(): void {
      saveStateToStorage(store.state, storage, storageKey);
    },

    // ========== HISTORY ACTIONS ==========
    transposeScore(semitones: number): boolean {
      if (!Number.isInteger(semitones)) return false;
      const { fullRowData, placedNotes } = store.state;
      const rows = new Map(fullRowData.map((pitch, index) => [pitch.midi, index]));
      const next = placedNotes.map(note => {
        if (note.isDrum) return note;
        const pitch = fullRowData[note.globalRow ?? note.row]?.midi;
        const row = pitch === undefined ? undefined : rows.get(pitch + semitones);
        if (row === undefined) return null;
        return { ...note, row, globalRow: row };
      });
      if (next.some(note => !note)) return false;
      store.state.placedNotes = next as typeof placedNotes;
      store.emit('notesChanged');
      store.recordState();
      return true;
    },

    recordState(): void {
      store.state.history = store.state.history.slice(0, store.state.historyIndex + 1);

      store.state.history.push(captureHistory(store));
      store.state.historyIndex++;
      store.emit('historyChanged');
      store.saveState();
    },

    undo(): void {
      restoreHistory(store.state.historyIndex - 1);
    },

    redo(): void {
      restoreHistory(store.state.historyIndex + 1);
    },

    clearSavedState(): void {
      if (storage) {
        storage.removeItem(storageKey);
        storage.removeItem('effectDialValues');
      }
      if (onClearState) {
        onClearState();
      }
    },

    // ========== VIEW ACTIONS ==========
    setPlaybackState(isPlaying: boolean, isPaused: boolean): void {
      store.state.isPlaying = isPlaying;
      store.state.isPaused = isPaused;
      store.emit('playbackStateChanged', { isPlaying, isPaused });
    },

    setLooping(isLooping: boolean): void {
      store.state.isLooping = isLooping;
      store.emit('loopingChanged', isLooping);
    },

    setPlaybackStartMacrobeat(index: number | null): void {
      const nextIndex = typeof index === 'number' && Number.isInteger(index) &&
        index >= 0 && index < store.state.macrobeatGroupings.length
        ? index
        : null;
      if (store.state.playbackStartMacrobeatIndex === nextIndex) return;
      store.state.playbackStartMacrobeatIndex = nextIndex;
      store.emit('playbackStartMacrobeatChanged', nextIndex);
    },

    setTempo(tempo: number): void {
      store.state.tempo = tempo;
      store.emit('tempoChanged', tempo);
    },

    setPlayheadMode(mode: 'cursor' | 'microbeat' | 'macrobeat'): void {
      store.state.playheadMode = mode;
      store.emit('playheadModeChanged', mode);
    },

    setAnnotations(annotations: AppState['annotations'], record = true): void {
      store.state.annotations = annotations;
      store.emit('annotationsChanged');
      if (record) store.recordState();
    },

    setSelectedTool(tool: string, tonicNumber?: string | number, drawTool?: AppState['selectedDrawTool']): void {
      const oldTool = store.state.selectedTool;
      const oldDrawTool = store.state.selectedDrawTool;
      if (oldTool !== tool || (drawTool && drawTool !== oldDrawTool)) {
        store.emit('toolChanging', { newTool: tool, oldTool });
      }
      if (oldTool !== tool) store.state.previousTool = oldTool;
      store.state.selectedTool = tool;
      if (drawTool) store.state.selectedDrawTool = drawTool;

      // Update tonic number if provided
      if (tonicNumber !== undefined) {
        const numericTonic = typeof tonicNumber === 'string' ? parseInt(tonicNumber, 10) : tonicNumber;
        if (!isNaN(numericTonic)) {
          store.state.selectedToolTonicNumber = numericTonic;
        }
      }

      store.emit('toolChanged', { newTool: tool, oldTool });
    },

    setSelectedNote(shape: 'circle' | 'oval' | 'diamond', color: string): void {
      const oldNote = { ...store.state.selectedNote };
      if (oldNote.shape !== shape || oldNote.color !== color) {
        store.emit('toolChanging', { newTool: store.state.selectedTool, oldTool: store.state.selectedTool });
      }
      store.state.selectedNote = { shape, color };
      store.emit('noteChanged', { newNote: store.state.selectedNote, oldNote });
    },

    setPitchRange(range: Partial<AppState['pitchRange']>): void {
      store.state.pitchRange = { ...store.state.pitchRange, ...range };
      store.emit('pitchRangeChanged', store.state.pitchRange);
    },

    setDegreeDisplayMode(mode: 'off' | 'diatonic' | 'modal'): void {
      if (mode !== 'off' && store.state.showPitchLabels) {
        store.state.showPitchLabels = false;
        store.emit('pitchLabelsChanged', false);
      }
      store.state.degreeDisplayMode = mode;
      store.emit('degreeDisplayModeChanged', mode);
    },

    setShowPitchLabels(show: boolean): void {
      if (show && store.state.degreeDisplayMode !== 'off') {
        store.state.degreeDisplayMode = 'off';
        store.emit('degreeDisplayModeChanged', 'off');
      }
      store.state.showPitchLabels = show;
      store.emit('pitchLabelsChanged', show);
    },

    setShowPitchOctaveLabels(show: boolean): void {
      store.state.showPitchOctaveLabels = show;
      store.emit('pitchOctaveLabelsChanged', show);
    },

    setLongNoteStyle(style: 'style1' | 'style2'): void {
      store.state.longNoteStyle = style;
      store.emit('longNoteStyleChanged', style);
    },

    toggleAccidentalMode(type: 'sharp' | 'flat'): void {
      store.state.accidentalMode[type] = !store.state.accidentalMode[type];
      store.emit('accidentalModeChanged', store.state.accidentalMode);
    },

    toggleFrequencyLabels(): void {
      store.state.showFrequencyLabels = !store.state.showFrequencyLabels;
      store.emit('frequencyLabelsChanged', store.state.showFrequencyLabels);
    },

    toggleOctaveLabels(): void {
      store.state.showOctaveLabels = !store.state.showOctaveLabels;
      store.emit('octaveLabelsChanged', store.state.showOctaveLabels);
    },

    toggleFocusColours(): void {
      store.state.focusColours = !store.state.focusColours;
      store.emit('focusColoursChanged', store.state.focusColours);
    },

    toggleWaveformExtendedView(): void {
      store.state.waveformExtendedView = !store.state.waveformExtendedView;
      store.emit('waveformExtendedViewChanged', store.state.waveformExtendedView);
    },

    setLayoutConfig(config: { cellWidth?: number; cellHeight?: number; columnWidths?: number[] }): void {
      if (config.cellWidth !== undefined) {
        store.state.cellWidth = config.cellWidth;
      }
      if (config.cellHeight !== undefined) {
        store.state.cellHeight = config.cellHeight;
      }
      if (config.columnWidths !== undefined) {
        store.state.columnWidths = config.columnWidths;
      }
      store.emit('layoutConfigChanged', config);
    },

    setDeviceProfile(profile: Partial<AppState['deviceProfile']>): void {
      store.state.deviceProfile = { ...store.state.deviceProfile, ...profile };
      store.emit('deviceProfileChanged', store.state.deviceProfile);
    },

    setPrintPreviewActive(isActive: boolean): void {
      store.state.isPrintPreviewActive = isActive;
      store.emit('printPreviewStateChanged', isActive);
    },

    setPrintOptions(options: Partial<AppState['printOptions']>): void {
      store.state.printOptions = { ...store.state.printOptions, ...options };
      store.emit('printOptionsChanged', store.state.printOptions);
    },

    setAdsrTimeAxisScale(scale: number): void {
      store.state.adsrTimeAxisScale = scale;
      store.emit('adsrTimeAxisScaleChanged', scale);
    },

    setAdsrComponentWidth(): void {
      // Placeholder - implementation depends on app-specific logic
    },

    shiftGridUp(): void {
      // Placeholder - implementation depends on app-specific logic
    },

    shiftGridDown(): void {
      // Placeholder - implementation depends on app-specific logic
    },

    setGridPosition(): void {
      // Placeholder - implementation depends on app-specific logic
    },

    setKeySignature(key?: string): void {
      store.state.keySignature = key;
      store.emit('keySignatureChanged', key);
    },

    // ========== HARMONY ACTIONS ==========
    setActiveChordIntervals(intervals: string[]): void {
      store.state.activeChordIntervals = intervals;
      store.emit('activeChordIntervalsChanged', intervals);
    },

    setIntervalsInversion(isInverted: boolean): void {
      store.state.isIntervalsInverted = isInverted;
      store.emit('intervalsInversionChanged', isInverted);
    },

    setChordPosition(position: number): void {
      store.state.chordPositionState = position;
      store.emit('chordPositionChanged', position);
    },

    // ========== TIMBRE ACTIONS ==========
    setChannelVolume(color: string, volume: number): void {
      const timbre = store.state.timbres[color];
      if (!timbre || !Number.isFinite(volume)) return;
      const next = Math.max(0, Math.min(1, volume));
      if ((timbre.channelVolume ?? 1) === next) return;
      timbre.channelVolume = next;
      store.emit('channelVolumeChanged', color);
    },

    setADSR(color: string, adsr: Partial<AppState['timbres'][string]['adsr']>): void {
      if (store.state.timbres[color]) {
        store.state.timbres[color].adsr = { ...store.state.timbres[color].adsr, ...adsr };
        store.emit('timbreChanged', color);
      }
    },

    setHarmonicCoefficients(color: string, coeffs: Float32Array): void {
      if (store.state.timbres[color]) {
        store.state.timbres[color].coeffs = coeffs;
        store.emit('timbreChanged', color);
      }
    },

    setHarmonicPhases(color: string, phases: Float32Array): void {
      if (store.state.timbres[color]) {
        store.state.timbres[color].phases = phases;
        store.emit('timbreChanged', color);
      }
    },

    setFilterSettings(color: string, settings: Partial<AppState['timbres'][string]['filter']>): void {
      if (store.state.timbres[color]) {
        store.state.timbres[color].filter = { ...store.state.timbres[color].filter, ...settings };
        store.emit('timbreChanged', color);
        store.emit('filterChanged', color);
      }
    },

    applyPreset(color: string, preset: Partial<AppState['timbres'][string]>): void {
      const timbre = store.state.timbres[color];
      if (!timbre) {
        return;
      }

      Object.assign(timbre, preset);

      // Clone arrays so each voice owns its own spectrum data.
      if (preset.adsr) {
        timbre.adsr = { ...timbre.adsr, ...preset.adsr };
      }
      if (preset.filter) {
        timbre.filter = { ...timbre.filter, ...preset.filter };
      }
      if (preset.coeffs) {
        timbre.coeffs = new Float32Array(preset.coeffs);
      }
      if (preset.phases) {
        timbre.phases = new Float32Array(preset.phases);
      }

      // Keep UI preset selection in sync with applied preset identity.
      if (typeof preset.name === 'string' && preset.name.length > 0) {
        timbre.activePresetName = preset.name;
      } else if (typeof preset.activePresetName === 'string' && preset.activePresetName.length > 0) {
        timbre.activePresetName = preset.activePresetName;
      }

      store.emit('timbreChanged', color);
    },

    // ========== NOTE ACTIONS ==========
    // Extracted from note actions module
    ...createNoteActions(noteActionCallbacks),

    // ========== SIXTEENTH STAMP ACTIONS ==========
    // Extracted from sixteenth stamp actions module
    ...createSixteenthStampActions(sixteenthStampActionCallbacks),

    // ========== TRIPLET STAMP ACTIONS ==========
    // Extracted from triplet stamp actions module
    ...createTripletStampActions(tripletStampActionCallbacks),

    // ========== THREE-SIXTEENTH STAMP ACTIONS ==========
    // Extracted from three-sixteenth stamp actions module
    ...createSixteenthThreeStampActions(sixteenthThreeStampActionCallbacks),

    // ========== RHYTHM ACTIONS ==========
    // Extracted from rhythm actions module
    ...createRhythmActions(rhythmActionCallbacks)
  };

  function restoreHistory(index: number): void {
    const state = store.state;
    const entry = state.history[index];
    if (!entry) return;

    const snapshot: HistoryEntry = JSON.parse(JSON.stringify(entry));
    state.historyIndex = index;
    state.placedNotes = snapshot.notes;
    state.placedChords = snapshot.placedChords;
    state.tonicSignGroups = snapshot.tonicSignGroups;
    state.sixteenthStampPlacements = snapshot.sixteenthStampPlacements;
    state.tripletStampPlacements = snapshot.tripletStampPlacements;
    state.sixteenthThreeStampPlacements = snapshot.sixteenthThreeStampPlacements;
    state.annotations = snapshot.annotations;
    state.timbres = restoreTimbres(snapshot.timbres);
    state.macrobeatGroupings = snapshot.macrobeatGroupings;
    state.macrobeatBoundaryStyles = snapshot.macrobeatBoundaryStyles;
    state.appendedMeasureStart = snapshot.appendedMeasureStart;
    state.hasAnacrusis = snapshot.hasAnacrusis;
    store._anacrusisCache = snapshot.anacrusisCache;
    state.tempoModulationMarkers = snapshot.tempoModulationMarkers;
    if ((state.playbackStartMacrobeatIndex ?? -1) >= state.macrobeatGroupings.length) {
      store.setPlaybackStartMacrobeat(null);
    }
    store.emit('anacrusisChanged', state.hasAnacrusis);
    store.emit('tempoModulationMarkersChanged');
    store.emit('rhythmStructureChanged');
    store.emit('notesChanged');
    store.emit('sixteenthStampPlacementsChanged');
    store.emit('tripletStampPlacementsChanged');
    store.emit('sixteenthThreeStampPlacementsChanged');
    if (state.selectedNote?.color) store.emit('timbreChanged', state.selectedNote.color);
    store.emit('annotationsChanged');
    store.emit('historyChanged');
    store.saveState();
  }

  if (!configInitialState?.history?.length) {
    store.state.history = [captureHistory(store)];
    store.state.historyIndex = 0;
  }

  // Set up automatic persistence on key events
  if (storage) {
    store.on('tempoChanged', () => store.saveState());
    store.on('degreeDisplayModeChanged', () => store.saveState());
    store.on('pitchLabelsChanged', () => store.saveState());
    store.on('pitchOctaveLabelsChanged', () => store.saveState());
    store.on('longNoteStyleChanged', () => store.saveState());
    store.on('playheadModeChanged', () => store.saveState());
  }

  // Save initial state if cold start
  if (isColdStart && storage) {
    store.saveState();
  }

  return store;
}

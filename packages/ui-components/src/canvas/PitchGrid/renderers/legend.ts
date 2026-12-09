/**
 * Legend Renderer
 *
 * Pure rendering functions for pitch grid legends (Y-axis labels).
 * All dependencies are passed explicitly as parameters - no store access.
 */

import type { PitchRowData, AccidentalMode } from '@mlt/types';
import type { CoordinateUtils, LegendHighlightConfig, LegendHighlightEntry } from '../types.js';
import { drawHorizontalLines, type HorizontalLinesConfig } from './gridLines.js';
import { getPitchRowBounds } from './coordinateUtils.js';

// ============================================================================
// Types
// ============================================================================

export interface LegendRenderConfig {
  /** Full pitch data array */
  fullRowData: PitchRowData[];
  /** Cell width in pixels */
  cellWidth: number;
  /** Cell height in pixels */
  cellHeight: number;
  /** Width of each legend column (A and B) in pixels */
  legendColumnWidth: number;
  reverseLeftLegendColumns?: boolean;
  /** Color mode for rendering */
  colorMode: 'color' | 'bw';
  /** Whether to show frequency labels instead of pitch names */
  showFrequencyLabels: boolean;
  /** Whether to show octave numbers in labels */
  showOctaveLabels: boolean;
  /** 0–1 reveal: slide pitch letters left while octave suffixes fade in. Explicit label overrides stay unchanged. */
  octaveLabelProgress?: number;
  /** Whether the legend should display any text labels */
  showLegendLabels: boolean;
  /** Whether accidental rows should display pitch-name text */
  showAccidentalLabels: boolean;
  /** Accidental display mode */
  accidentalMode: AccidentalMode;
  /** Set of pitch classes that should be focused (0-11), null = show all */
  focusedPitchClasses: Set<number> | null;
  /** Whether focus coloring is enabled */
  focusColorsEnabled: boolean;
  /** Optional highlight overlay for a specific pitch */
  highlight?: LegendHighlightConfig;
  /** Optional label overrides by pitch class (0-11). When set, replaces pitch name with the override string. */
  labelOverrides?: Map<number, string>;
  labelScale?: number;
  /** Optional label overrides by exact MIDI pitch. These take priority over pitch-class overrides. */
  midiLabelOverrides?: Map<number, string>;
  /** Whole cells owned by an animated replacement rather than this canvas. */
  hiddenMidi?: ReadonlySet<number>;
  /** Whether horizontal pitch lines should be rendered beneath the legend cells. */
  extendHorizontalGridLinesBehindLegend?: boolean;
  /** Pitch-class reference used to style the horizontal pitch lines. */
  horizontalGridReferencePitchClass?: number | null;
  /** Use Student Notation's fixed line weights and red C reference. */
  horizontalGridStyle?: 'default' | 'student-notation';
  /** Color used for the emphasized solid reference line. */
  horizontalGridReferenceLineColor?: string;
  horizontalGridAccent?: HorizontalLinesConfig['horizontalGridAccent'];
  horizontalGridTonicPitchClass?: number;
  /** Color used for ordinary solid horizontal lines. */
  horizontalGridDefaultLineColor?: string;
  /** Pixel width used for ordinary solid horizontal lines. */
  horizontalGridDefaultLineWidth?: number;
  /** Pixel width used for the emphasized dashed horizontal line. */
  horizontalGridDashedLineWidth?: number;
}

export interface LegendRenderOptions {
  /** Starting row index to render */
  startRow: number;
  /** Ending row index to render */
  endRow: number;
  /** Coordinate utilities */
  coords: CoordinateUtils;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Strip octave suffix from a label.
 */
function stripOctaveSuffix(label: string): string {
  const withoutOctave = label.replace(/\d+$/, '');
  return withoutOctave.length > 0 ? withoutOctave : label;
}

/**
 * Snap a value to the nearest device pixel for crisp rendering.
 */
function snapToDevicePixel(value: number, pixelRatio: number): number {
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
    return value;
  }
  return Math.round(value * pixelRatio) / pixelRatio;
}

/**
 * Calculate font size based on cell dimensions and label length.
 */
export function getLegendFontSize(
  cellWidth: number,
  cellHeight: number,
  labelLength: number,
  pixelRatio: number
): number {
  const baseFontSize = Math.max(10, Math.min(cellWidth * 1.2, cellHeight * 1.2));
  const sizeMultiplier = labelLength <= 3 ? 1 : 0.7;
  const resolutionBoost = pixelRatio <= 1 ? 1.08 : 1;
  return snapToDevicePixel(baseFontSize * sizeMultiplier * resolutionBoost, pixelRatio);
}

/** Keep animated DOM legend labels outlined like the canvas text. */
export function getLegendTextStrokeWidth(pixelRatio: number): number {
  return Math.max(1.2, 2.5 / pixelRatio);
}

/**
 * Get the canvas pixel ratio for HiDPI displays.
 */
function getCanvasPixelRatio(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 1;

  // Check if canvas has been scaled for HiDPI
  const transform = ctx.getTransform();
  return transform.a || window.devicePixelRatio || 1;
}

/**
 * Get pitch class (0-11) from a pitch row.
 */
function getPitchClassFromRow(row: PitchRowData): number {
  // If midi is available, use it
  if (typeof row.midi === 'number') {
    return row.midi % 12;
  }
  // If pitchClass is available, use it
  if (typeof row.pitchClass === 'number') {
    return row.pitchClass;
  }
  // Fall back to parsing the pitch name
  const noteMap: Record<string, number> = {
    'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
  };
  const baseNote = row.pitch.charAt(0).toUpperCase();
  let pc = noteMap[baseNote] ?? 0;
  if (row.pitch.includes('#') || row.pitch.includes('♯')) pc++;
  if (row.pitch.includes('b') || row.pitch.includes('♭')) pc--;
  return ((pc % 12) + 12) % 12;
}

/**
 * Normalize highlight input into a flat list.
 */
function normalizeHighlights(highlight?: LegendHighlightConfig): LegendHighlightEntry[] {
  if (!highlight) return [];
  return Array.isArray(highlight) ? highlight : [highlight];
}

/**
 * Determine if a row should be focused based on pitch class.
 */
function isRowFocused(
  row: PitchRowData,
  focusedPitchClasses: Set<number> | null
): boolean {
  if (!focusedPitchClasses || focusedPitchClasses.size === 0) {
    return true; // No focus filter = all rows focused
  }
  const pc = getPitchClassFromRow(row);
  return focusedPitchClasses.has(pc);
}

/**
 * Process a label based on accidental mode and display settings.
 */
function processLabel(
  row: PitchRowData,
  config: LegendRenderConfig
): string | null {
  const {
    showFrequencyLabels,
    showOctaveLabels,
    showLegendLabels,
    showAccidentalLabels,
    accidentalMode,
    focusColorsEnabled,
    focusedPitchClasses,
    labelOverrides,
    midiLabelOverrides,
  } = config;

  if (!showLegendLabels || (row.isAccidental && !showAccidentalLabels)) {
    return null;
  }

  if (midiLabelOverrides && typeof row.midi === 'number') {
    const midiOverride = midiLabelOverrides.get(row.midi);
    if (midiOverride !== undefined) return midiOverride;
  }

  // Pitch-class label overrides take priority over the row's default label.
  if (labelOverrides && labelOverrides.size > 0) {
    const pc = getPitchClassFromRow(row);
    const override = labelOverrides.get(pc);
    if (override !== undefined) {
      return override;
    }
    // Explicit override map is active but this pitch class is not mapped.
    // Render as transparent/empty instead of falling back to pitch labels.
    return null;
  }

  const finalizeLabel = (value: string): string =>
    showOctaveLabels ? value : stripOctaveSuffix(value);

  // Hz mode
  if (showFrequencyLabels) {
    // When focus is active, hide non-focused rows
    if (focusColorsEnabled && focusedPitchClasses && focusedPitchClasses.size > 0) {
      if (!isRowFocused(row, focusedPitchClasses)) {
        return null;
      }
    }
    return String(Math.round(row.frequency));
  }

  // Use direct field access for pitch names
  const { flatName, sharpName, isAccidental } = row;
  const { sharp, flat } = accidentalMode;

  // For natural notes, flatName === sharpName
  if (!isAccidental) {
    return finalizeLabel(flatName);
  }

  // Accidental handling
  if (sharp && flat) {
    return finalizeLabel(row.pitch); // Combined notation like 'Bb/A#7'
  } else if (sharp && !flat) {
    return finalizeLabel(sharpName);
  } else if (flat && !sharp) {
    return finalizeLabel(flatName);
  } else {
    // Both off - hide accidentals
    return null;
  }
}

// ============================================================================
// Main Rendering Functions
// ============================================================================

/**
 * Draw a single legend (left or right) to its own canvas.
 */
export function drawLegend(
  ctx: CanvasRenderingContext2D,
  config: LegendRenderConfig,
  options: LegendRenderOptions,
  columnsOrder: readonly ('A' | 'B')[]
): void {
  const { fullRowData, cellWidth, cellHeight, legendColumnWidth, colorMode, focusColorsEnabled, focusedPitchClasses, accidentalMode } = config;
  const { startRow, endRow, coords } = options;

  const pixelRatio = getCanvasPixelRatio(ctx.canvas);
  const snap = (value: number): number => snapToDevicePixel(value, pixelRatio);
  const highlightEntries = normalizeHighlights(config.highlight);
  const labelScale = config.labelScale ?? 1;
  const outlineWidth = getLegendTextStrokeWidth(pixelRatio);

  // Each legend has two columns (A and B), split evenly
  const colWidth = legendColumnWidth;

  let cumulativeX = 0;

  for (const colLabel of columnsOrder) {
    for (let rowIndex = startRow; rowIndex <= endRow; rowIndex++) {
      const row = fullRowData[rowIndex];
      if (!row || row.isBoundary) continue;
      if (typeof row.midi === 'number' && config.hiddenMidi?.has(row.midi)) continue;

      // Only render rows that match this column
      if (row.column !== colLabel) continue;

      const y = coords.getRowY(rowIndex);
      const bounds = getPitchRowBounds(
        rowIndex,
        fullRowData,
        coords,
        cellHeight,
      );
      const cellTop = snap(bounds.top);
      const cellBottom = snap(bounds.bottom);
      const seamOverlap = 1 / pixelRatio;
      const renderedCellHeight = Math.max(seamOverlap, cellBottom - cellTop + seamOverlap);
      const isFocused = isRowFocused(row, focusedPitchClasses);

      // Explicit degree-label maps define their own chromatic visibility relative
      // to the tonic, which is not necessarily aligned with piano-key accidentals.
      const hasExplicitLabelMap = Boolean(config.labelOverrides?.size);
      const isAccidentalHidden =
        !hasExplicitLabelMap && !accidentalMode.sharp && !accidentalMode.flat;
      const shouldHideAccidental = row.isAccidental && isAccidentalHidden;
      const shouldHideLabel =
        !config.showLegendLabels ||
        (row.isAccidental && !config.showAccidentalLabels);

      // Get the label to draw
      const label = processLabel(row, config);
      if (label === null && !shouldHideLabel) continue;

      // Determine background color
      let bgColor = colorMode === 'bw' ? '#ffffff' : (row.hex || '#ffffff');
      if (focusColorsEnabled && !isFocused) {
        bgColor = '#ffffff';
      }

      // Determine text alpha
      let textAlpha = 'FF';
      if (shouldHideAccidental) {
        textAlpha = '00';
      } else if (focusColorsEnabled && !isFocused) {
        textAlpha = '55';
      }

      // Draw background
      ctx.fillStyle = shouldHideAccidental ? 'rgba(255,255,255,0)' : bgColor;
      ctx.fillRect(cumulativeX, cellTop, colWidth, renderedCellHeight);

      const rowHighlights = highlightEntries.filter(highlight => highlight.opacity > 0 && (
        typeof highlight.midi === 'number'
          ? row.midi === Math.round(highlight.midi)
          : typeof highlight.pitchClass === 'number' && getPitchClassFromRow(row) === highlight.pitchClass
      ));
      // Optional cell overlay; label glows are drawn behind the text below.
      for (const highlight of rowHighlights) {
        if (highlight.style === 'glow') continue;
        ctx.save();
        ctx.globalAlpha = Math.min(highlight.opacity, 1);
        ctx.fillStyle = highlight.color ?? '#ffff00';
        ctx.fillRect(cumulativeX, cellTop, colWidth, renderedCellHeight);
        ctx.restore();
      }

      if (label === null) continue;

      // Draw text
      const fontSize = getLegendFontSize(cellWidth, cellHeight, label.length, pixelRatio) * labelScale;

      ctx.font = `bold ${fontSize}px 'Atkinson Hyperlegible Next', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const textX = snap(cumulativeX + colWidth / 2);
      const textY = snap(y);

      if (labelScale > 1) {
        const metrics = ctx.measureText(label);
        const inkWidth = Math.max(1, metrics.width, 2 * metrics.actualBoundingBoxLeft, 2 * metrics.actualBoundingBoxRight);
        const fit = Math.min(
          (colWidth * 0.85 - outlineWidth) / inkWidth,
          ((textY - cellTop) * 0.85 - outlineWidth / 2) / Math.max(1, metrics.actualBoundingBoxAscent),
          ((cellBottom - textY) * 0.85 - outlineWidth / 2) / Math.max(1, metrics.actualBoundingBoxDescent),
        );
        if (fit <= 0) continue;
        if (fit < 1) ctx.font = `bold ${fontSize * fit}px 'Atkinson Hyperlegible Next', sans-serif`;
      }

      const progress = Number.isFinite(config.octaveLabelProgress)
        ? Math.max(0, Math.min(1, config.octaveLabelProgress!)) : 1;
      const hasOverride = config.labelOverrides?.has(getPitchClassFromRow(row))
        || (typeof row.midi === 'number' && config.midiLabelOverrides?.has(row.midi));
      const parts = progress < 1 && config.showOctaveLabels && !config.showFrequencyLabels && !hasOverride
        ? /^([A-G](?:♭|♯|b|#)?)(-?\d+)$/.exec(label) : null;
      const fullWidth = parts ? ctx.measureText(label).width : 0;
      const letterWidth = parts ? ctx.measureText(parts[1]).width : 0;
      const octaveWidth = parts ? ctx.measureText(parts[2]).width : 0;
      const drawText = (method: 'fillText' | 'strokeText'): void => {
        if (!parts) {
          ctx[method](label, textX, textY);
          return;
        }
        ctx[method](parts[1], textX - progress * (fullWidth - letterWidth) / 2, textY);
        ctx.save();
        ctx.globalAlpha *= progress;
        ctx[method](parts[2], textX + (fullWidth - octaveWidth) / 2, textY);
        ctx.restore();
      };

      if (!shouldHideLabel && !shouldHideAccidental && textAlpha === 'FF') {
        for (const highlight of rowHighlights) {
          if (highlight.style !== 'glow') continue;
          ctx.save();
          ctx.globalAlpha = Math.min(highlight.opacity, 1);
          ctx.shadowColor = highlight.color ?? '#ffff00';
          ctx.shadowBlur = cellWidth * 0.6;
          ctx.fillStyle = ctx.shadowColor;
          drawText('fillText');
          ctx.restore();
        }
      }

      // Text stroke (outline)
      ctx.strokeStyle = `#212529${textAlpha}`;
      ctx.lineWidth = outlineWidth;
      ctx.lineJoin = 'round';
      drawText('strokeText');

      // Text fill
      ctx.fillStyle = `#ffffff${textAlpha}`;
      drawText('fillText');
    }

    cumulativeX += colWidth;
  }

  let lowestRenderableRow = fullRowData.length - 1;
  while (
    lowestRenderableRow >= 0 &&
    (!fullRowData[lowestRenderableRow] || fullRowData[lowestRenderableRow]?.isBoundary)
  ) {
    lowestRenderableRow -= 1;
  }

  const finalRow = fullRowData[endRow];
  const isTrueGamutFloor = finalRow?.toneNote === 'A0';
  if (
    endRow === lowestRenderableRow &&
    finalRow &&
    !finalRow.isBoundary &&
    isTrueGamutFloor
  ) {
    const paddingColumn = finalRow.column === 'A' ? 'B' : 'A';
    const paddingColumnIndex = columnsOrder.indexOf(paddingColumn);
    const logicalCanvasHeight = ctx.canvas.height / pixelRatio;
    const paddingTop = Math.max(
      0,
      Math.min(logicalCanvasHeight, coords.getRowY(endRow)),
    );

    if (paddingColumnIndex >= 0 && logicalCanvasHeight > paddingTop) {
      // A/B legend cells are staggered by half a row. At the gamut floor,
      // paint the unused half-cell below A0 black to match Student Notation.
      ctx.fillStyle = '#000000';
      ctx.fillRect(
        paddingColumnIndex * colWidth,
        paddingTop,
        colWidth,
        logicalCanvasHeight - paddingTop,
      );
    }
  }
}

/**
 * Draw both left and right legends to separate canvases.
 */
export function drawLegendsToSeparateCanvases(
  leftCtx: CanvasRenderingContext2D | null,
  rightCtx: CanvasRenderingContext2D | null,
  config: LegendRenderConfig,
  options: LegendRenderOptions
): void {
  const drawGridLineUnderlay = (ctx: CanvasRenderingContext2D): void => {
    if (!config.extendHorizontalGridLinesBehindLegend) return;
    const pixelRatio = getCanvasPixelRatio(ctx.canvas);
    const width = ctx.canvas.width / pixelRatio;
    const height = ctx.canvas.height / pixelRatio;
    drawHorizontalLines(
      ctx,
      {
        fullRowData: config.fullRowData,
        cellHeight: config.cellHeight,
        viewportHeight: height,
        viewportWidth: width,
        colorMode: config.colorMode,
        horizontalGridStyle: config.horizontalGridStyle,
        horizontalGridReferencePitchClass: config.horizontalGridReferencePitchClass,
        horizontalGridReferenceLineColor: config.horizontalGridReferenceLineColor,
        horizontalGridAccent: config.horizontalGridAccent,
        horizontalGridTonicPitchClass: config.horizontalGridTonicPitchClass,
        horizontalGridDefaultLineColor: config.horizontalGridDefaultLineColor,
        horizontalGridDefaultLineWidth: config.horizontalGridDefaultLineWidth,
        horizontalGridDashedLineWidth: config.horizontalGridDashedLineWidth,
      },
      options.coords,
      options.startRow,
      options.endRow,
      0,
      width,
    );
  };

  if (leftCtx) {
    // Clear the canvas
    leftCtx.clearRect(0, 0, leftCtx.canvas.width, leftCtx.canvas.height);
    drawGridLineUnderlay(leftCtx);
    drawLegend(leftCtx, config, options, config.reverseLeftLegendColumns ? ['A', 'B'] : ['B', 'A']);
  }

  // Right legend: A column first, then B (reading from left to right away from grid)
  if (rightCtx) {
    rightCtx.clearRect(0, 0, rightCtx.canvas.width, rightCtx.canvas.height);
    drawGridLineUnderlay(rightCtx);
    drawLegend(rightCtx, config, options, ['A', 'B'] as const);
  }
}

/**
 * Calculate which pitch classes should be focused based on placed tonic signs.
 * This is a helper that can be used by the app to build the focusedPitchClasses set.
 */
export function calculateFocusedPitchClasses(
  tonicPitchClasses: number[],
  scaleIntervals: number[] = [0, 2, 4, 5, 7, 9, 11] // Major scale by default
): Set<number> {
  const focused = new Set<number>();

  for (const tonicPc of tonicPitchClasses) {
    for (const interval of scaleIntervals) {
      focused.add((tonicPc + interval) % 12);
    }
  }

  return focused;
}

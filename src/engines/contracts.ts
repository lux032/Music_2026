import type { CircadianDayRecord, TelemetryData, WrappedData } from '../types/wrapped';
import type { WorldId, WrappedAppState } from '../state/useWrappedStore';

/**
 * Contract for src/engines/audioSynth.ts
 * Zero-dependency Web Audio 2:3:4 harmonic data sonification + tactile acoustic cues.
 */
export interface HarmonicAudioEngine {
  isEnabled(): boolean;
  setEnabled(enabled: boolean): Promise<boolean>;
  playHourHarmonic(hour: number, listens: number, maxListens: number, dateSeed?: string): void;
  playDaySweep(day: CircadianDayRecord, onHour?: (hour: number) => void): () => void;
  playTactileTick(kind?: 'detent' | 'overtake' | 'ink' | 'switch'): void;
  stopAll(): void;
  dispose(): void;
}

/**
 * Contract for src/engines/posterExporter.ts
 * High-resolution Canvas PNG keepsake exporter (9:16 social & 3:4 archival print).
 */
export interface PosterExportOptions {
  world: WorldId;
  format: 'mobile-9-16' | 'print-3-4';
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  selectedDay?: CircadianDayRecord | null;
  highlightNote?: string;
}

export interface PosterRenderResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
  permalink: string;
  usedFallbackScale: boolean;
}

/**
 * Contract for src/engines/suminagashiEngine.ts
 * 60fps pure 2D Canvas Suminagashi marbling fluid engine.
 */
export interface SuminagashiSeedDrop {
  label: string;
  weight: number;
  color: string;
  xNorm: number;
  yNorm: number;
}

export interface SuminagashiEngineOptions {
  canvas: HTMLCanvasElement;
  seeds: SuminagashiSeedDrop[];
  reducedMotion?: boolean;
  onFlowMetric?: (velocity: number, dropCount: number) => void;
}

export interface SuminagashiController {
  dropInk(color: string, radius?: number, xNorm?: number, yNorm?: number): void;
  fanWave(strength?: number): void;
  swirlVortex(xNorm?: number, yNorm?: number, strength?: number): void;
  resetBasin(): void;
  setOverturnSplit(overtaken: boolean): void;
  resize(): void;
  dispose(): void;
}

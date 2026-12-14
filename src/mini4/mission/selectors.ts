/**
 * SELENE — First Light · Derived mission values (mini 4)
 * ---------------------------------------------------------------------------
 * Pure functions that turn mission state into the numbers and labels the HUD
 * renders. Keeping them here means the same numbers can be reused by a
 * telemetry overlay, a test, or a status line.
 */

import { PHASE_HINTS, PHASE_LABELS, phaseProgress } from './machine';
import type {
  ConstructionItem,
  MissionState,
  Objective,
  SampleRecord,
  ToggleablePanelId,
} from './types';

/** The mission clock reading in seconds, honouring the active clock source. */
export function selectMet(state: MissionState): number {
  return state.host.clockSource === 'host'
    ? state.host.metSeconds
    : state.host.localMetSeconds;
}

/**
 * Formats mission elapsed time.
 *   0 -> "T+ 00:00:00"      90061 -> "T+ 1d 01:01:01"
 */
export function formatMet(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
  return days > 0 ? `T+ ${days}d ${clock}` : `T+ ${clock}`;
}

/** Short, tabular readout of the clock, e.g. "02:14:32". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600) % 24;
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
}

/** Human label for the current phase. */
export function selectPhaseLabel(state: MissionState): string {
  return PHASE_LABELS[state.phase];
}

/** One-line hint under the phase label. */
export function selectPhaseHint(state: MissionState): string {
  return PHASE_HINTS[state.phase];
}

/** How far through the mission timeline we are, 0-1. */
export function selectPhaseProgress(state: MissionState): number {
  return phaseProgress(state.phase);
}

/** True when the given panel is open. */
export function selectPanelOpen(panel: ToggleablePanelId) {
  return (state: MissionState): boolean => state.openPanels.includes(panel);
}

/** Objectives that are still open. */
export function selectOpenObjectives(state: MissionState): readonly Objective[] {
  return state.objectives.filter((o) => o.status !== 'done');
}

/** The objective currently being worked, if any. */
export function selectActiveObjective(state: MissionState): Objective | undefined {
  return state.objectives.find((o) => o.status === 'active');
}

/** Fraction of objectives closed, 0-1. */
export function selectObjectiveCompletion(state: MissionState): number {
  if (state.objectives.length === 0) return 0;
  const done = state.objectives.filter((o) => o.status === 'done').length;
  return done / state.objectives.length;
}

/** Overall construction completion, averaged across work packages, 0-1. */
export function selectConstructionCompletion(state: MissionState): number {
  if (state.construction.length === 0) return 0;
  const total = state.construction.reduce((sum, item) => sum + item.progress, 0);
  return total / state.construction.length;
}

/** The construction item that is closest to done but not finished. */
export function selectNextConstructionItem(
  state: MissionState,
): ConstructionItem | undefined {
  return state.construction
    .filter((item) => item.status !== 'ready')
    .sort((a, b) => b.progress - a.progress)[0];
}

/** Samples that have been sealed and logged. */
export function selectSecuredSamples(state: MissionState): readonly SampleRecord[] {
  return state.samples.filter((s) => s.status === 'secured');
}

/** The most recent sample, used as the default selection in the panel. */
export function selectLatestSample(state: MissionState): SampleRecord | undefined {
  return state.samples.length ? state.samples[state.samples.length - 1] : undefined;
}

/**
 * Consumable pressure, 0-1, where 1 is fully stocked.
 * The HUD highlights the lowest of oxygen, water and battery.
 */
export function selectConsumablePressure(state: MissionState): number {
  const values = [
    state.lifeSupport.o2Pct / 100,
    Math.min(1, state.lifeSupport.waterL / 420),
    state.power.batteryPct / 100,
  ];
  return Math.min(...values);
}

/** True when the mission has no connected scene module (HUD-only fallback). */
export function selectStandalone(state: MissionState): boolean {
  return !state.host.connected;
}

/** A short summary of the systems log tail for the compact readout. */
export function selectLastLog(state: MissionState) {
  return state.log.length ? state.log[state.log.length - 1] : undefined;
}

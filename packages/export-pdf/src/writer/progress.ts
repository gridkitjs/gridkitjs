import type { ExportProgress } from "@gridkitjs/core";

import { now, type StopSignal } from "../platform";

/** Tells the app how far an export is. */
export interface Progress {
  /** So many steps, or parts of one, are done. */
  readonly advance: (steps: number) => void;
  /** The file is ready. */
  readonly finish: () => void;
}

export interface ProgressInput {
  readonly onProgress: ((progress: ExportProgress) => void) | undefined;
  /** How many steps the export takes. */
  readonly total: number;
  /** Nothing is told once it aborts. */
  readonly signal: StopSignal;
}

/** The least time between two reports. */
const REPORT_MS = 100;

/**
 * Counts the steps of one export. `done` is the `total` in the last report
 * alone, so that an app can take it for the end.
 */
export function createProgress({
  onProgress,
  total,
  signal,
}: ProgressInput): Progress {
  let done = 0;
  let reportedAt = now();
  const report = (progress: ExportProgress) => {
    if (!signal.aborted) onProgress?.(progress);
  };
  return {
    advance: (steps) => {
      done += steps;
      if (now() - reportedAt < REPORT_MS) return;
      reportedAt = now();
      report({ done: Math.min(Math.floor(done), total - 1), total });
    },
    finish: () => {
      // Without a step there is nothing to divide by.
      const all = Math.max(1, total);
      report({ done: all, total: all });
    },
  };
}

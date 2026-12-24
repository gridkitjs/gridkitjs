import type { ExportProgress, ExportTable } from "@gridkitjs/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import { pdfWriter } from "../src/index";
import { CONTEXT, tableOf } from "./support/exports";

/** Every read of the clock is so much later than the one before. */
function stubClock(step: number) {
  let time = 0;
  vi.stubGlobal("performance", { now: () => (time += step) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

async function reportsOf(
  table: ExportTable,
  onReport: (progress: ExportProgress, abort: () => void) => void = () =>
    undefined,
) {
  const reports: ExportProgress[] = [];
  const controller = new AbortController();
  const onProgress = (progress: ExportProgress) => {
    reports.push(progress);
    onReport(progress, () => {
      controller.abort(new Error("The user left."));
    });
  };
  const options = { onProgress, signal: controller.signal };
  await Promise.resolve(
    pdfWriter().write(table, { ...CONTEXT, options }),
  ).catch(() => undefined);
  return reports;
}

const ROWS = Array.from({ length: 199 }, (_, row) => [`row ${String(row)}`]);

describe("progress", () => {
  test("only goes forward, and is all done once, at the end", async () => {
    stubClock(100);
    const reports = await reportsOf(tableOf(ROWS));
    const dones = reports.map(({ done }) => done);

    expect(new Set(reports.map(({ total }) => total))).toEqual(new Set([600]));
    expect(dones.length).toBeGreaterThan(300);
    expect(dones).toEqual(dones.toSorted((a, b) => a - b));
    expect(dones.at(-1)).toBe(600);
    expect(dones.filter((done) => done === 600)).toHaveLength(1);
    // Some of it while the pages are drawn.
    expect(dones.some((done) => done > 400 && done < 600)).toBe(true);
  });

  test("is told ten times a second at most", async () => {
    stubClock(1);
    const reports = await reportsOf(tableOf(ROWS));

    // Each step reads the clock once or twice, or three times at a pause.
    expect(reports.length).toBeGreaterThan(3);
    expect(reports.length).toBeLessThan(20);
  });

  test("is told once for a table without rows", async () => {
    stubClock(0);
    const nothing = tableOf([], { header: false, columnCount: 1 });
    expect(await reportsOf(nothing)).toEqual([{ done: 1, total: 1 }]);
    expect(await reportsOf(tableOf([]))).toEqual([{ done: 1, total: 1 }]);
  });

  test("ends when the export is cancelled", async () => {
    stubClock(100);
    const reports = await reportsOf(tableOf(ROWS), ({ done }, abort) => {
      if (done === 5) abort();
    });

    expect(reports.at(-1)?.done).toBe(5);
  });

  test("rejects the export with what its function throws", async () => {
    const error = new Error("No such bar.");
    const onProgress = () => {
      throw error;
    };

    await expect(
      pdfWriter().write(tableOf(ROWS), { ...CONTEXT, options: { onProgress } }),
    ).rejects.toBe(error);
  });
});

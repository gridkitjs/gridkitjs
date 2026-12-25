/**
 * What an export may take. A limit in counts or bytes is close to what is
 * measured; the one in seconds is several times that, for a slow runner, and
 * only catches what grew out of proportion.
 */
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import type { ExportProgress, ExportTable } from "@gridkitjs/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import { pdfWriter, type PdfWriterOptions } from "../src/index";
import { CONTEXT, tableOf, write } from "./support/exports";
import { NOTO_SANS, NOTO_SANS_BOLD } from "./support/fontFiles";

const COLUMNS = 10;
const FONTS: PdfWriterOptions = {
  fonts: { regular: NOTO_SANS, bold: NOTO_SANS_BOLD },
};

const largeTable = (rowCount: number): ExportTable =>
  tableOf(
    Array.from({ length: rowCount }, (_, row) =>
      Array.from({ length: COLUMNS }, (_unused, column) =>
        column % 3 === 0 ? `Ред ${String(row)}` : String(row * 7.25 + column),
      ),
    ),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a table of 100,000 cells", () => {
  const ROWS = 10_000;

  test("takes seconds of a processor's time", async () => {
    const table = largeTable(ROWS);
    const start = process.cpuUsage();
    await write(table, FONTS);
    // Not the time on the clock, which the tests that run beside it add to.
    const { user, system } = process.cpuUsage(start);

    expect((user + system) / 1e6).toBeLessThan(10);
  });

  test.each([
    ["with tags", true, 34, 1.2],
    ["without", false, 12, 0.1],
  ])(
    "makes a small file %s",
    async (_, tagged, bytesPerCell, objectsPerCell) => {
      const bytes = await write(largeTable(ROWS), { ...FONTS, tagged });

      expect(bytes.length).toBeLessThan(ROWS * COLUMNS * bytesPerCell);
      const [, size] =
        /\/Size (\d+)/.exec(Buffer.from(bytes).toString("latin1")) ?? [];
      expect(Number(size)).toBeLessThan(ROWS * COLUMNS * objectsPerCell);
    },
  );
});

test("others have their turn after every few rows, and after a page", async () => {
  // Every look at the clock finds that a slice, and the time between two
  // reports, is over.
  let time = 0;
  vi.stubGlobal("performance", { now: () => (time += 1000) });
  let turns = 0;
  const count = () => {
    turns += 1;
    timer = setImmediate(count);
  };
  let timer = setImmediate(count);

  const rowCount = 1000;
  /** How many steps, three to a row, were done in each turn. */
  const stepsInTurn = new Map<number, number>();
  let before = 0;
  const onProgress = ({ done }: ExportProgress) => {
    stepsInTurn.set(turns, (stepsInTurn.get(turns) ?? 0) + done - before);
    before = done;
  };
  try {
    await write(largeTable(rowCount), FONTS, {
      ...CONTEXT,
      options: { onProgress },
    });
  } finally {
    clearImmediate(timer);
  }

  // The column names are a row too.
  expect(before).toBe((rowCount + 1) * 3);
  // A page has 45 rows or so.
  expect(Math.max(...stepsInTurn.values())).toBeLessThan(60);
});

test("nothing of an export is kept, though its writer is", async () => {
  setFlagsFromString("--expose-gc");
  const collectGarbage = runInNewContext("gc") as () => void;
  const heapInUse = async () => {
    // What a promise held is let go of a turn later.
    for (let round = 0; round < 3; round += 1) {
      await new Promise((resolve) => setImmediate(resolve));
      collectGarbage();
    }
    return process.memoryUsage().heapUsed;
  };
  const writer = pdfWriter(FONTS);
  const exportOne = async () => {
    const table = largeTable(1000);
    await writer.write(table, CONTEXT);
    return new WeakRef(table);
  };

  await exportOne();
  const before = await heapInUse();
  const tables = [];
  for (let round = 0; round < 5; round += 1) tables.push(await exportOne());
  const after = await heapInUse();

  expect(tables.map((table) => table.deref())).toEqual(
    tables.map(() => undefined),
  );
  expect(after - before).toBeLessThan(5e6);
  expect(writer.write).toBeTypeOf("function");
});

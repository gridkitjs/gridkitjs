import type { ExportWriteContext } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { pdfWriter, type PdfWriterOptions } from "../src/index";
import { CONTEXT, tableOf } from "./support/exports";

const REASON = new Error("The user left.");

const LARGE = tableOf(
  Array.from({ length: 5_000 }, (_, row) =>
    ["name", "city", "note"].map((text) => `${text} ${String(row)}`),
  ),
);

/** An export under way, and what cancels it. */
function start(options: PdfWriterOptions, table = LARGE) {
  const controller = new AbortController();
  const context: ExportWriteContext = {
    ...CONTEXT,
    options: { signal: controller.signal },
  };
  return {
    writing: Promise.resolve(pdfWriter(options).write(table, context)),
    cancel: () => {
      controller.abort(REASON);
    },
  };
}

describe("a cancelled export", () => {
  test("stops while the table is laid out", async () => {
    let asked = 0;
    const { writing, cancel } = start({
      cellStyle: ({ rowIndex }) => {
        asked = rowIndex;
        if (rowIndex === 100) cancel();
        return undefined;
      },
    });

    await expect(writing).rejects.toBe(REASON);
    expect(asked).toBeLessThan(LARGE.rows.length - 1);
  });

  test("stops while the pages are drawn", async () => {
    const { writing, cancel } = start({
      pageFooter: ({ page, pageCount }) => {
        if (pageCount > 1 && page === pageCount) cancel();
        return undefined;
      },
    });

    await expect(writing).rejects.toBe(REASON);
  });

  test("does not wait for a font", async () => {
    const { writing, cancel } = start({
      fonts: { regular: () => new Promise(() => undefined) },
    });
    cancel();

    await expect(writing).rejects.toBe(REASON);
  });
});

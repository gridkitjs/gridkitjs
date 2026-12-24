import type { ExportTable } from "@gridkitjs/core";
import { expect, test } from "vitest";

import { createWarnings } from "../src/errors";
import { HELVETICA } from "../src/font/builtInFonts";
import { measureColumns } from "../src/layout/columnNeeds";
import { fitColumns } from "../src/layout/columnWidths";
import { createRowLayout } from "../src/layout/rowLayout";
import { readTable } from "../src/layout/tableRows";
import { finish, readerOf } from "../src/layout/testing";
import type { CellStyle } from "../src/layout/text";
import { createBuiltInFace } from "../src/text/builtInFace";
import { createTextIssues } from "../src/text/textIssues";
import { createTextMeasurer } from "../src/text/textMeasurer";

const NAMES = [
  "Ann Smith",
  "Zoë O'Neill-Brown",
  "Jean\u2011Luc Müller",
  "A much longer name than any of the others, with a comma",
];

const TABLE: ExportTable = {
  columns: ["name", "amount", "note"].map((id) => ({
    id,
    header: id,
    type: "string",
    alignment: id === "amount" ? "right" : "left",
    width: 100,
  })),
  header: true,
  rows: NAMES.map((name, index) => ({
    kind: "data",
    rowId: String(index),
    cells: [name, `${String(index * 1234.5)} €`, "first\nsecond"].map(
      (text) => ({ value: text, text }),
    ),
  })),
  footer: null,
};

test("real text stays on one line in a column made for it", () => {
  const { regular } = HELVETICA;
  const issues = createTextIssues(
    {
      hasSuppliedFont: false,
      missingGlyphs: "error",
      unsupportedText: "error",
    },
    createWarnings(),
  );
  const measurer = createTextMeasurer(createBuiltInFace(regular).draw, issues);
  const style = (alignment: CellStyle["alignment"]): CellStyle => ({
    measurer,
    ascent: regular.metrics.ascent / 1000,
    descent: regular.metrics.descent / 1000,
    fontSize: 9,
    lineHeight: 1.3,
    alignment,
    verticalAlignment: "top",
  });
  const rows = finish(
    readTable(TABLE, {
      ...readerOf(TABLE.columns, (_, column) =>
        style(column?.alignment ?? "left"),
      ),
      prepare: (text, { measurer: own }, place) =>
        own === measurer ? measurer.prepare(text, place) : text,
    }),
  );
  const specs = TABLE.columns.map(() => ({
    width: { kind: "auto" } as const,
    minWidth: 0,
    keepsLines: true,
    repeats: undefined,
  }));
  const needs = finish(
    measureColumns(
      rows,
      specs.map(() => true),
    ),
  );

  // Wide enough, and so narrow that the table is scaled to about 0.8.
  for (const width of [523, 300]) {
    const fit = fitColumns(specs, needs, {
      width,
      padding: 5,
      fitToWidth: "auto",
    });
    expect(fit.slices).toHaveLength(1);
    const layout = createRowLayout(fit, {
      padding: { x: 5, y: 3 },
      maxLines: [],
    });
    for (const row of rows) {
      const measured = layout.measure(row);
      const cells = layout.place(row, measured, {
        slice: 0,
        top: 0,
        height: measured.height,
      });
      const texts = cells.map(({ lines }) => lines.map(({ text }) => text));
      expect(texts).toEqual(row.cells.map(({ text }) => text.split("\n")));

      const amount = cells[1];
      const [line] = amount?.lines ?? [];
      if (amount === undefined || line === undefined) throw new Error();
      expect(line.x + measurer.measure(line.text) * 9).toBeCloseTo(
        amount.box.x + amount.box.width - 5,
      );
    }
  }
});

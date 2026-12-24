import type { ExportColumn } from "@gridkitjs/core";

import type { RowKind, TableReader } from "./tableRows";
import type { CellStyle, TextLine, TextMeasurer } from "./text";
import type { Work } from "./work";

/** Runs work to its end without a pause. */
export function finish<Result>(work: Work<Result>): Result {
  for (;;) {
    const step = work.next();
    if (step.done === true) return step.value;
  }
}

/** Each character is as wide as the text is high; lines break at spaces. */
export const SQUARE: TextMeasurer = {
  measure: (line) => line.length,
  wrap: (text, width) => {
    const most = Math.max(1, Math.floor(width + 1e-6));
    const lines = text.split("\n").flatMap((paragraph) => {
      const own: TextLine[] = [];
      let line = "";
      for (const word of paragraph.split(" ")) {
        const longer = line === "" ? word : `${line} ${word}`;
        if (longer.length <= most) {
          line = longer;
          continue;
        }
        if (line !== "") own.push({ text: line, endsWord: true });
        line = word;
        while (line.length > most) {
          own.push({ text: line.slice(0, most), endsWord: false });
          line = line.slice(most);
        }
      }
      return [...own, { text: line, endsWord: true }];
    });
    return lines.with(-1, { text: lines.at(-1)?.text ?? "", endsWord: false });
  },
  widestLine: (text) =>
    Math.max(...text.split("\n").map((line) => line.length)),
  widestWord: (text) => Math.max(...text.split(/\s/).map((w) => w.length)),
  shorten: (line, width) => `${line.slice(0, Math.floor(width + 1e-6) - 1)}…`,
};

/** Lines are 10 points high, and characters 10 points wide. */
export const PLAIN: CellStyle = {
  measurer: SQUARE,
  ascent: 0.75,
  descent: -0.25,
  fontSize: 10,
  lineHeight: 1,
  alignment: "left",
  verticalAlignment: "top",
};

/** Reads the texts a table has, each in the style `styleOf` gives its cell. */
export function readerOf(
  columns: readonly ExportColumn[],
  styleOf: (kind: RowKind, column?: ExportColumn) => CellStyle = () => PLAIN,
): TableReader {
  return {
    rowCells: (kind, row) =>
      columns.map((column, index) => ({
        text:
          row === undefined ? column.header : (row.cells[index]?.text ?? ""),
        style: styleOf(kind, column),
      })),
    label: ({ label }) => ({ text: label, style: styleOf("group") }),
    prepare: (text) => text,
  };
}

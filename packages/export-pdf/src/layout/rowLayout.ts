import type { ColumnAlignment } from "@gridkitjs/core";

import { LEVEL_INDENT } from "./columnNeeds";
import type { SliceColumn, TableFit } from "./columnWidths";
import type { TableRow } from "./tableRows";
import {
  type CellStyle,
  lineHeightOf,
  type PlacedLine,
  placeLines,
  type VerticalAlignment,
  wrapText,
} from "./text";

/** The space around a cell's text, on each side. */
export interface CellPadding {
  readonly x: number;
  readonly y: number;
}

/** A cell on one of the pages across, before its text is wrapped. */
export interface CellBox<Style extends CellStyle = CellStyle> {
  /** Which page across it is on. */
  readonly slice: number;
  /** Which of the table's columns it starts in. */
  readonly column: number;
  /** How many of the page's columns it covers. */
  readonly span: number;
  /** From the table's left edge. */
  readonly x: number;
  readonly width: number;
  /** How far its text starts from the padding. */
  readonly indent: number;
  readonly text: string;
  readonly style: Style;
  /** The address the text leads to. */
  readonly link: string | undefined;
  readonly alignment: ColumnAlignment;
  /** Whether an earlier page across has it too. */
  readonly isRepeated: boolean;
}

/** How high a row is, and its texts that do not stay as they are. */
export interface MeasuredRow {
  readonly height: number;
  /**
   * Lines by the cell's place in `cellsOf`, only where they are not the text
   * itself: most cells of a large table are one line, and need no memory.
   */
  readonly wrapped: ReadonlyMap<number, readonly string[]> | undefined;
}

/** Lines `from` up to, and not including, `to`. */
export interface LineRange {
  readonly from: number;
  readonly to: number;
}

/** The lines of one cell, for cutting its row in two. */
export interface LineStack {
  readonly count: number;
  readonly lineHeight: number;
}

/** A cell as it is drawn. */
export interface PlacedCell<Style extends CellStyle = CellStyle> {
  readonly box: CellBox<Style>;
  readonly lines: readonly PlacedLine[];
}

/** How cells are filled, beside their styles. */
export interface CellRules {
  readonly padding: CellPadding;
  /**
   * The most lines a row of data has in each column, `undefined` for no
   * limit. Names, labels and totals are never cut.
   */
  readonly maxLines: readonly (number | undefined)[];
}

/** Turns rows into cells on pages, for one table and its columns' widths. */
export interface RowLayout {
  /** A row's cells on every page across, the pages one after another. */
  readonly cellsOf: <Style extends CellStyle>(
    row: TableRow<Style>,
  ) => readonly CellBox<Style>[];
  /** Wraps a row's texts. A row is as high as its highest cell on any page. */
  readonly measure: (row: TableRow) => MeasuredRow;
  readonly stacksOf: (
    row: TableRow,
    measured: MeasuredRow,
  ) => readonly LineStack[];
  /**
   * What to draw of a row on one page across, `top` being where the row
   * starts. `ranges` are the lines of each cell to draw, by its place in
   * `cellsOf`, for a row that does not fit a page whole.
   */
  readonly place: <Style extends CellStyle>(
    row: TableRow<Style>,
    measured: MeasuredRow,
    at: {
      readonly slice: number;
      readonly top: number;
      readonly ranges?: readonly LineRange[] | undefined;
    },
  ) => readonly PlacedCell<Style>[];
}

/** The most of a cell's width that an indent takes. */
const MOST_INDENT = 0.5;

/** How much of the room a row has beside a cell's lines is above them. */
const TOP_SHARES: Readonly<Record<VerticalAlignment, number>> = {
  top: 0,
  middle: 0.5,
  bottom: 1,
};

/** How many of a page's columns a label covers: up to the next aggregate. */
function labelSpan(
  { cells }: TableRow,
  columns: readonly SliceColumn[],
): number {
  const next = columns.findIndex(
    ({ index }, position) => position > 0 && cells[index]?.text !== "",
  );
  return next === -1 ? columns.length : next;
}

export function createRowLayout(
  { slices }: TableFit,
  { padding, maxLines }: CellRules,
): RowLayout {
  const innerWidth = ({ width, indent }: CellBox) =>
    width - 2 * padding.x - indent;

  const wrapBox = ({ kind }: TableRow, box: CellBox) => {
    const { text, style, column } = box;
    const width = innerWidth(box);
    const lines = wrapText(text, style, width);
    const most = kind === "data" ? maxLines[column] : undefined;
    if (most === undefined || lines.length <= most) return lines;
    const kept = lines.slice(0, most);
    const last = kept.pop() ?? "";
    return [...kept, style.measurer.shorten(last, width / style.fontSize)];
  };

  const linesOf = (box: CellBox, measured: MeasuredRow, cell: number) =>
    measured.wrapped?.get(cell) ?? [box.text];

  /**
   * The label of a group is on the first page, and on the others that start
   * with a repeated column, as what tells their rows apart.
   */
  const labelBox = <Style extends CellStyle>(
    row: TableRow<Style>,
    slice: number,
  ): CellBox<Style> | undefined => {
    const columns = slices[slice]?.columns ?? [];
    const [first] = columns;
    if (row.label === undefined || first === undefined) return undefined;
    if (slice > 0 && !first.isRepeated) return undefined;
    const { level, cells } = row.label;
    const cell = cells[first.index];
    if (cell === undefined) return undefined;
    const { text, style, link } = cell;
    const span = labelSpan(row, columns);
    const last = columns[span - 1] ?? first;
    const width = last.x + last.width - first.x;
    return {
      slice,
      column: first.index,
      span,
      x: first.x,
      width,
      indent: Math.min(
        level * LEVEL_INDENT,
        Math.max(0, width - 2 * padding.x) * MOST_INDENT,
      ),
      text,
      style,
      link,
      alignment: "left",
      isRepeated: first.isRepeated,
    };
  };

  const cellsOf = <Style extends CellStyle>(
    row: TableRow<Style>,
  ): readonly CellBox<Style>[] => {
    const boxes: CellBox<Style>[] = [];
    slices.forEach(({ columns }, slice) => {
      const label = labelBox(row, slice);
      if (label !== undefined) boxes.push(label);
      for (const { index, x, width, isRepeated } of columns.slice(
        label?.span ?? 0,
      )) {
        const cell = row.cells[index];
        if (cell === undefined) continue;
        const { text, style, link } = cell;
        boxes.push({
          slice,
          column: index,
          span: 1,
          x,
          width,
          indent: 0,
          text,
          style,
          link,
          alignment: style.alignment,
          isRepeated,
        });
      }
    });
    return boxes;
  };

  return {
    cellsOf,
    measure: (row) => {
      let height = 0;
      let wrapped: Map<number, readonly string[]> | undefined;
      cellsOf(row).forEach((box, cell) => {
        const lines = wrapBox(row, box);
        if (lines.length !== 1 || lines[0] !== box.text) {
          wrapped = (wrapped ?? new Map()).set(cell, lines);
        }
        height = Math.max(height, lines.length * lineHeightOf(box.style));
      });
      return { height: height + 2 * padding.y, wrapped };
    },
    stacksOf: (row, measured) =>
      cellsOf(row).map((box, cell) => ({
        count: linesOf(box, measured, cell).length,
        lineHeight: lineHeightOf(box.style),
      })),
    place: (row, measured, { slice, top, ranges }) =>
      cellsOf(row).flatMap((box, cell) => {
        if (box.slice !== slice) return [];
        const { style } = box;
        const lines = linesOf(box, measured, cell);
        const range = ranges?.[cell];
        // The parts of a row that is cut are read from the top of each page.
        const room =
          range === undefined
            ? measured.height -
              2 * padding.y -
              lines.length * lineHeightOf(style)
            : 0;
        const placed = placeLines(
          range === undefined ? lines : lines.slice(range.from, range.to),
          style,
          box.alignment,
          {
            x: box.x + padding.x + box.indent,
            top: top + padding.y + room * TOP_SHARES[style.verticalAlignment],
            width: innerWidth(box),
          },
        );
        return [{ box, lines: placed }];
      }),
  };
}

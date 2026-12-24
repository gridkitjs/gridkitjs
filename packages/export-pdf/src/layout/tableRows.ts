import type {
  ExportGroupRow,
  ExportRow,
  ExportTable,
  ExportTotalRow,
} from "@gridkitjs/core";

import type { CellPlace } from "../errors";
import type { ImageBox } from "./image";
import type { CellStyle } from "./text";
import { visitAll, type Work } from "./work";

export type RowKind = "header" | "data" | "group" | "groupSummary" | "total";

/** A row of the export that is not the column names. */
export type BodyRow = ExportRow | ExportTotalRow;

/** What a cell holds: a text, and how it is set. */
export interface TableCell<Style extends CellStyle = CellStyle> {
  readonly text: string;
  readonly style: Style;
  /** The address the text leads to. */
  readonly link?: string | undefined;
  /** Drawn in the place of a text, which is empty then. */
  readonly image?: ImageBox | undefined;
}

/** The label of a group's header row. */
export interface GroupLabel<Style extends CellStyle = CellStyle> {
  /** Nesting depth, 0 for a top-level group. */
  readonly level: number;
  /**
   * What it is in each column it can start in. It takes the place of the cell
   * there, so the aggregate that cell has follows it.
   */
  readonly cells: readonly TableCell<Style>[];
}

export interface TableRow<Style extends CellStyle = CellStyle> {
  readonly kind: RowKind;
  /** A cell per column, its text ready to be measured and drawn. */
  readonly cells: readonly TableCell<Style>[];
  /** A group header's, and no other row's. */
  readonly label?: GroupLabel<Style>;
}

/** What reading a table asks its caller for, with texts as the app has them. */
export interface TableReader<Style extends CellStyle = CellStyle> {
  /**
   * The cells of a row, one per column. Called once per row, in order. `row`
   * is missing for the column names, and `index` is its place in the body.
   */
  readonly rowCells: (
    kind: RowKind,
    row: BodyRow | undefined,
    index: number,
  ) => readonly TableCell<Style>[];
  /** A group's label. Called once per group header, before its cells. */
  readonly label: (row: ExportGroupRow, index: number) => TableCell<Style>;
  /** A text as it can be drawn in a style. */
  readonly prepare: (text: string, style: Style, place: CellPlace) => string;
}

/** Between a label and the aggregate in its cell. */
const LABEL_GAP = "  ";

/** A kind of row from a later `core` is a row of cells like any other. */
function kindOf(row: BodyRow): RowKind {
  switch (row.kind) {
    case "group":
    case "groupSummary":
    case "total":
      return row.kind;
    default:
      return "data";
  }
}

/** What messages call a row. */
export function rowName(row: BodyRow): string {
  switch (row.kind) {
    case "data":
      return row.rowId;
    case "group":
      return row.label;
    case "groupSummary":
      return "group summary";
    default:
      return row.kind;
  }
}

/** How many rows `readTable` gives. */
export function countRows({
  columns,
  header,
  rows,
  footer,
}: ExportTable): number {
  if (columns.length === 0) return 0;
  return rows.length + (header ? 1 : 0) + (footer === null ? 0 : 1);
}

/**
 * A group's label in the place of each of its row's cells. A cell whose text
 * is a link makes one of all of it, unless the label is a link itself.
 */
function labelCells<Style extends CellStyle>(
  label: TableCell<Style>,
  cells: readonly TableCell<Style>[],
): readonly TableCell<Style>[] {
  return cells.map(({ text, link }) =>
    text === ""
      ? label
      : {
          text: label.text + LABEL_GAP + text,
          style: label.style,
          link: label.link ?? link,
        },
  );
}

/**
 * The rows of a table from top to bottom: the column names if it has them,
 * the body, and the grand total. A table without columns has no rows.
 */
export function* readTable<Style extends CellStyle>(
  { columns, header, rows, footer }: ExportTable,
  { rowCells, label, prepare }: TableReader<Style>,
): Work<readonly TableRow<Style>[]> {
  if (columns.length === 0) return [];
  const result: TableRow<Style>[] = [];

  /** Most texts can be drawn as they are, and their cells are kept. */
  const prepareCells = (cells: readonly TableCell<Style>[], row: string) =>
    cells.map((cell, index) => {
      const place = { columnId: columns[index]?.id ?? "", row };
      const text = prepare(cell.text, cell.style, place);
      return text === cell.text ? cell : { ...cell, text };
    });

  if (header) {
    const kind = "header";
    result.push({
      kind,
      cells: prepareCells(rowCells(kind, undefined, 0), kind),
    });
  }
  const body: readonly BodyRow[] = footer === null ? rows : [...rows, footer];
  yield* visitAll(body, (row, index) => {
    const kind = kindOf(row);
    const name = rowName(row);
    if (row.kind !== "group") {
      const cells = prepareCells(rowCells(kind, row, index), name);
      result.push({ kind, cells });
      return;
    }
    const own = label(row, index);
    const cells = rowCells(kind, row, index);
    result.push({
      kind,
      cells: prepareCells(cells, name),
      label: {
        level: row.level,
        cells: prepareCells(labelCells(own, cells), name),
      },
    });
  });
  return result;
}

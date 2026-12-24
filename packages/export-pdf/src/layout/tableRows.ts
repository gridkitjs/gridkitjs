import type {
  ExportColumn,
  ExportGroupRow,
  ExportRow,
  ExportTable,
  ExportTotalRow,
} from "@gridkitjs/core";

import type { CellPlace } from "../errors";
import type { CellStyle } from "./text";
import { visitAll, type Work } from "./work";

export type RowKind = "header" | "data" | "group" | "groupSummary" | "total";

/** A row of the export that is not the column names. */
export type BodyRow = ExportRow | ExportTotalRow;

/** A cell with its text ready to be measured and drawn. */
export interface TableCell<Style extends CellStyle = CellStyle> {
  readonly text: string;
  readonly style: Style;
}

/** The label of a group's header row. */
export interface GroupLabel<Style extends CellStyle = CellStyle> {
  /** Nesting depth, 0 for a top-level group. */
  readonly level: number;
  /**
   * What it reads in each column it can start in. It takes the place of the
   * cell there, so the aggregate that cell has follows it.
   */
  readonly texts: readonly string[];
  readonly style: Style;
}

export interface TableRow<Style extends CellStyle = CellStyle> {
  readonly kind: RowKind;
  /** A cell per column. */
  readonly cells: readonly TableCell<Style>[];
  /** A group header's, and no other row's. */
  readonly label?: GroupLabel<Style>;
}

/** What reading a table asks its caller for. */
export interface TableReader<Style extends CellStyle = CellStyle> {
  /**
   * The style of each of a row's cells. Called once per row, in order. `row`
   * is missing for the column names, and `index` is its place in the body.
   */
  readonly rowStyles: (
    kind: RowKind,
    row: BodyRow | undefined,
    index: number,
  ) => readonly Style[];
  /** Called once per group header, before its cells. */
  readonly labelStyle: (row: ExportGroupRow, index: number) => Style;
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
 * The rows of a table from top to bottom: the column names if it has them,
 * the body, and the grand total. A table without columns has no rows.
 */
export function* readTable<Style extends CellStyle>(
  { columns, header, rows, footer }: ExportTable,
  { rowStyles, labelStyle, prepare }: TableReader<Style>,
): Work<readonly TableRow<Style>[]> {
  if (columns.length === 0) return [];
  const result: TableRow<Style>[] = [];

  const readCells = (
    styles: readonly Style[],
    name: string,
    textOf: (column: ExportColumn | undefined, index: number) => string,
  ) =>
    styles.map((style, index) => {
      const column = columns[index];
      const place = { columnId: column?.id ?? "", row: name };
      return { text: prepare(textOf(column, index), style, place), style };
    });

  const readLabel = (
    row: ExportGroupRow,
    rowIndex: number,
  ): GroupLabel<Style> => {
    const style = labelStyle(row, rowIndex);
    const texts = columns.map(({ id }, index) => {
      const aggregate = row.cells[index]?.text ?? "";
      const text =
        aggregate === "" ? row.label : row.label + LABEL_GAP + aggregate;
      return prepare(text, style, { columnId: id, row: row.label });
    });
    return { level: row.level, texts, style };
  };

  if (header) {
    const kind = "header";
    const cells = readCells(
      rowStyles(kind, undefined, 0),
      kind,
      (column) => column?.header ?? "",
    );
    result.push({ kind, cells });
  }
  const body: readonly BodyRow[] = footer === null ? rows : [...rows, footer];
  yield* visitAll(body, (row, rowIndex) => {
    const kind = kindOf(row);
    const label =
      row.kind === "group" ? { label: readLabel(row, rowIndex) } : {};
    const cells = readCells(
      rowStyles(kind, row, rowIndex),
      rowName(row),
      (_, index) => row.cells[index]?.text ?? "",
    );
    result.push({ kind, cells, ...label });
  });
  return result;
}

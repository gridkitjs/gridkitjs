import type { ExportCell, ExportColumn } from "@gridkitjs/core";

import { type CellPlace, describePlace } from "../errors";
import { type BodyRow, rowName, type TableReader } from "../layout/tableRows";
import type { DrawnCellStyle, Look } from "./look";
import { type PdfCellStyle, readStyle } from "./styles";

/** A cell that `cellStyle` is asked about. All of it is to be read only. */
export interface PdfCellContext<Row = unknown> {
  readonly column: ExportColumn;
  /**
   * Its value and its text. The label of a group's header is a cell too, in
   * the first column, with the label for both.
   */
  readonly cell: ExportCell;
  readonly rowKind: "data" | "group" | "groupSummary" | "total";
  /** The app's own row, for a row of data. */
  readonly row: Row | undefined;
  /** The row's id, for a row of data. */
  readonly rowId: string | undefined;
  /**
   * Which row of the table it is in, from 0. Group headers and summaries
   * count, and the column names do not.
   */
  readonly rowIndex: number;
  /** How deep a group's header or summary is nested, and 0 for other rows. */
  readonly level: number;
}

/**
 * The app's function as the writer calls it. Only the app knows the type of
 * its rows, which is `never` here so that a function for any type fits.
 */
export type CellStyleFunction = (
  context: PdfCellContext<never>,
) => PdfCellStyle | undefined;

/**
 * Gives each cell of a table its style: the look's, with the changes the app's
 * `cellStyle` asks for. Cells that ask for the same share one object, as a
 * large table has hundreds of thousands of them.
 */
export function createCellStyles(
  look: Look,
  columns: readonly ExportColumn[],
  cellStyle: CellStyleFunction | undefined,
): Pick<TableReader<DrawnCellStyle>, "rowStyles" | "labelStyle"> {
  const changed = new Map<DrawnCellStyle, Map<string, DrawnCellStyle>>();
  let dataRows = 0;

  const change = (
    style: DrawnCellStyle,
    asked: PdfCellStyle,
    place: CellPlace,
  ): DrawnCellStyle => {
    const own = changed.get(style) ?? new Map<string, DrawnCellStyle>();
    changed.set(style, own);
    const key = JSON.stringify(asked);
    const known = own.get(key);
    if (known !== undefined) return known;
    const choices = readStyle(
      asked,
      (field) => `the ${field} cellStyle returned for ${describePlace(place)}`,
    );
    const result = look.change(style, choices);
    own.set(key, result);
    return result;
  };

  /** Asks about the cells of one row. */
  const askerFor =
    (
      ask: CellStyleFunction,
      rowKind: PdfCellContext["rowKind"],
      row: BodyRow,
      rowIndex: number,
    ) =>
    (style: DrawnCellStyle, column: number, cell = row.cells[column]) => {
      const own = columns[column];
      if (own === undefined || cell === undefined) return style;
      const isData = row.kind === "data";
      const asked = ask({
        column: own,
        cell,
        rowKind,
        row: isData ? (row.row as never) : undefined,
        rowId: isData ? row.rowId : undefined,
        rowIndex,
        level: "level" in row ? row.level : 0,
      });
      return asked === undefined
        ? style
        : change(style, asked, { columnId: own.id, row: rowName(row) });
    };

  return {
    rowStyles: (kind, row, index) => {
      if (kind === "data") dataRows += 1;
      const styles = look.cells(kind, kind === "data" && dataRows % 2 === 0);
      if (cellStyle === undefined || kind === "header" || row === undefined) {
        return styles;
      }
      const ask = askerFor(cellStyle, kind, row, index);
      return styles.map((style, column) => ask(style, column));
    },
    labelStyle: (row, index) => {
      if (cellStyle === undefined) return look.label;
      const cell = { value: row.label, text: row.label };
      return askerFor(cellStyle, "group", row, index)(look.label, 0, cell);
    },
  };
}

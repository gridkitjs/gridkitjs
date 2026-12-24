import type { ExportCell, ExportColumn } from "@gridkitjs/core";

import { type CellPlace, describePlace } from "../errors";
import {
  type BodyRow,
  rowName,
  type TableCell,
  type TableReader,
} from "../layout/tableRows";
import type { ContentReader, PdfCellContent } from "./cellContent";
import type { DrawnCellStyle, Look } from "./look";
import { type PdfCellStyle, readStyle } from "./styles";

/**
 * A cell that `cellStyle` and `cellContent` are asked about. All of it is to
 * be read only.
 */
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
 * The app's functions as the writer calls them. Only the app knows the type of
 * its rows, which is `never` here so that a function for any type fits.
 */
export interface CellFunctions {
  readonly cellStyle:
    ((context: PdfCellContext<never>) => PdfCellStyle | undefined) | undefined;
  readonly cellContent:
    | ((context: PdfCellContext<never>) => PdfCellContent | undefined)
    | undefined;
}

export interface CellsInput {
  readonly look: Look;
  readonly columns: readonly ExportColumn[];
  readonly functions: CellFunctions;
  readonly readContent: ContentReader;
}

type Cell = TableCell<DrawnCellStyle>;

/**
 * Changes styles as `cellStyle` asks. Cells that ask for the same share one
 * object, as a large table has hundreds of thousands of them.
 */
function createStyleChanger(look: Look) {
  const changed = new Map<DrawnCellStyle, Map<string, DrawnCellStyle>>();
  return (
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
}

/**
 * Gives a table its cells: each with the text of the export in the look's
 * style, unless the app's functions ask for something else.
 */
export function createCells({
  look,
  columns,
  functions: { cellStyle, cellContent },
  readContent,
}: CellsInput): Pick<TableReader<DrawnCellStyle>, "rowCells" | "label"> {
  const change = createStyleChanger(look);
  let dataRows = 0;

  /** Asks about the cells of one row. */
  const askerFor = (
    rowKind: PdfCellContext["rowKind"],
    row: BodyRow,
    rowIndex: number,
  ) => {
    const isData = row.kind === "data";
    const own = {
      rowKind,
      row: isData ? (row.row as never) : undefined,
      rowId: isData ? row.rowId : undefined,
      rowIndex,
      level: "level" in row ? row.level : 0,
    };
    return (cell: ExportCell, column: ExportColumn, base: DrawnCellStyle) => {
      const { text } = cell;
      if (cellStyle === undefined && cellContent === undefined) {
        return { text, style: base };
      }
      const context = { column, cell, ...own };
      const place = { columnId: column.id, row: rowName(row) };
      const asked = cellStyle?.(context);
      const style = asked === undefined ? base : change(base, asked, place);
      const content = cellContent?.(context);
      return content === undefined
        ? { text, style }
        : readContent(content, { text, style }, { ...place, rowKind });
    };
  };

  return {
    rowCells: (kind, row, index) => {
      if (kind === "data") dataRows += 1;
      const styles = look.cells(kind, kind === "data" && dataRows % 2 === 0);
      if (kind === "header" || row === undefined) {
        return styles.map((style, column) => ({
          text: columns[column]?.header ?? "",
          style,
        }));
      }
      const ask = askerFor(kind, row, index);
      return styles.map((style, index): Cell => {
        const cell = row.cells[index];
        const column = columns[index];
        return cell === undefined || column === undefined
          ? { text: "", style }
          : ask(cell, column, style);
      });
    },
    label: (row, index) => {
      const { label } = row;
      const [column] = columns;
      return column === undefined
        ? { text: label, style: look.label }
        : askerFor("group", row, index)(
            { value: label, text: label },
            column,
            look.label,
          );
    },
  };
}

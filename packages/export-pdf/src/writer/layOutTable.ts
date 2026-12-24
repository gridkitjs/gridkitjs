import type { ExportColumn, ExportTable } from "@gridkitjs/core";

import { placeBand } from "../layout/bands";
import { measureColumns } from "../layout/columnNeeds";
import {
  type ColumnSpec,
  fitColumns,
  type FitToWidth,
  type TableFit,
} from "../layout/columnWidths";
import { type LaidOutPages, layoutPages } from "../layout/pages";
import {
  createRowLayout,
  type MeasuredRow,
  type RowLayout,
} from "../layout/rowLayout";
import { readTable, type TableRow } from "../layout/tableRows";
import {
  lineHeightOf,
  type PlacedLine,
  placeLines,
  wrapText,
} from "../layout/text";
import { visitAll, type Work } from "../layout/work";
import type { TextIssues } from "../text/textIssues";
import type { DrawnCellStyle, Look } from "./look";
import type { PageBox } from "./pageOptions";

export interface LayoutInput {
  readonly page: PageBox;
  readonly fitToWidth: FitToWidth;
  /** Above the table on the first page, `""` for none. */
  readonly title: string;
  readonly look: Look;
  readonly issues: TextIssues;
}

export interface LaidOutRow extends MeasuredRow {
  readonly row: TableRow<DrawnCellStyle>;
}

interface Title {
  /** From the title's top left corner. */
  readonly lines: readonly PlacedLine[];
  /** With the space under it. */
  readonly height: number;
}

/** A table with a place for everything in it, ready to be drawn. */
export interface LaidOutTable {
  readonly title: Title;
  readonly fit: TableFit;
  readonly layout: RowLayout;
  readonly rows: readonly LaidOutRow[];
  readonly pages: LaidOutPages;
}

/** A grid's pixels are 96 to the inch. */
const POINTS_PER_PIXEL = 0.75;

/** Between the title and the table. */
const TITLE_GAP = 10;

/**
 * Text wraps, and so its column can be as narrow as its words. A number, a
 * date or a yes or no is only read right on one line.
 */
function specOf({ type, width }: ExportColumn): ColumnSpec {
  return {
    width: { kind: "grid", points: width * POINTS_PER_PIXEL },
    minWidth: 0,
    keepsLines: type !== "string",
    repeats: undefined,
  };
}

function layOutTitle(text: string, { title }: Look, width: number): Title {
  if (text === "") return { lines: [], height: 0 };
  const prepared = title.typeface.measurer.prepare(text, { part: "title" });
  const lines = wrapText(prepared, title, width);
  return {
    lines: placeLines(lines, title, "left", { x: 0, top: 0, width }),
    height: lines.length * lineHeightOf(title) + TITLE_GAP,
  };
}

/** Finds a place for everything on the pages, without drawing any of it. */
export function* layOutTable(
  table: ExportTable,
  { page, fitToWidth, title: titleText, look, issues }: LayoutInput,
): Work<LaidOutTable> {
  const { margin } = page;
  const width = page.width - margin.left - margin.right;
  const { padding, pageNumber } = look;

  const title = layOutTitle(titleText, look, width);
  const tableRows = yield* readTable(table, {
    cellStyle: (kind, { alignment }) => look.cell(kind, alignment),
    labelStyle: () => look.cell("group", "left"),
    prepare: (text, { typeface }, place) =>
      typeface.measurer.prepare(text, place),
  });
  issues.check();

  const specs = table.columns.map(specOf);
  const needs = yield* measureColumns(
    tableRows,
    specs.map(({ keepsLines }) => keepsLines),
  );
  const fit = fitColumns(specs, needs, {
    width,
    padding: padding.x,
    fitToWidth,
  });

  const layout = createRowLayout(fit, { padding, maxLines: [] });
  const rows: LaidOutRow[] = [];
  yield* visitAll(tableRows, (row) => {
    rows.push({ row, ...layout.measure(row) });
  });

  const pages = yield* layoutPages({
    flow: {
      rows: rows.map(({ row: { kind }, height }) => ({ kind, height })),
      stacksOf: (index) => {
        const own = rows[index];
        return own === undefined ? [] : layout.stacksOf(own.row, own);
      },
      padding,
    },
    scale: fit.scale,
    sliceCount: fit.slices.length,
    height: page.height - margin.top - margin.bottom,
    titleHeight: title.height,
    bandsOf: (number, count) => {
      const text = pageNumber.typeface.measurer.prepare(
        `${String(number)} / ${String(count)}`,
        { part: "page number" },
      );
      return { footer: placeBand({ right: text }, pageNumber, width) };
    },
  });
  issues.check();
  return { title, fit, layout, rows, pages };
}

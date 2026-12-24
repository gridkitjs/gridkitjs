import type { ExportColumn, ExportTable } from "@gridkitjs/core";

import { invalidOptionError } from "../errors";
import { placeBand } from "../layout/bands";
import { measureColumns } from "../layout/columnNeeds";
import {
  type ColumnSpec,
  fitColumns,
  type FitToWidth,
  type TableFit,
} from "../layout/columnWidths";
import { type HeadingText, layOutHeading } from "../layout/heading";
import { type LaidOutPages, layoutPages } from "../layout/pages";
import {
  createRowLayout,
  type MeasuredRow,
  type RowLayout,
} from "../layout/rowLayout";
import { readTable, type TableRow } from "../layout/tableRows";
import { visitAll, type Work } from "../layout/work";
import type { TextIssues } from "../text/textIssues";
import { type CellStyleFunction, createCellStyles } from "./cellStyles";
import type { DrawnCellStyle, DrawnTextStyle, Look } from "./look";
import type { PageBox } from "./pageOptions";

export interface LayoutInput {
  readonly page: PageBox;
  readonly fitToWidth: FitToWidth;
  /** Above the table on the first page, `""` for none. */
  readonly title: string;
  readonly look: Look;
  readonly cellStyle: CellStyleFunction | undefined;
  readonly issues: TextIssues;
}

export interface LaidOutRow extends MeasuredRow {
  readonly row: TableRow<DrawnCellStyle>;
}

/** A table with a place for everything in it, ready to be drawn. */
export interface LaidOutTable {
  readonly fit: TableFit;
  readonly layout: RowLayout;
  readonly rows: readonly LaidOutRow[];
  readonly pages: LaidOutPages<DrawnTextStyle>;
}

/** A grid's pixels are 96 to the inch. */
const POINTS_PER_PIXEL = 0.75;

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

function headingTexts(
  title: string,
  look: Look,
): readonly HeadingText<DrawnTextStyle>[] {
  if (title === "") return [];
  const { measurer } = look.title.typeface;
  const text = measurer.prepare(title, { part: "title" });
  return [{ text, style: look.title }];
}

/** Finds a place for everything on the pages, without drawing any of it. */
export function* layOutTable(
  table: ExportTable,
  { page, fitToWidth, title, look, cellStyle, issues }: LayoutInput,
): Work<LaidOutTable> {
  const { margin } = page;
  const width = page.width - margin.left - margin.right;
  const { padding, pageFooter } = look;
  if (2 * padding.x >= width) {
    throw invalidOptionError("styles.cellPadding leaves no room for any text.");
  }

  const heading = headingTexts(title, look);
  const tableRows = yield* readTable(table, {
    ...createCellStyles(look, table.columns, cellStyle),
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
    headingFor: (pageHeight) => layOutHeading(heading, width, pageHeight),
    bandsOf: (number, count) => {
      const text = pageFooter.typeface.measurer.prepare(
        `${String(number)} / ${String(count)}`,
        { part: "page number" },
      );
      return { footer: placeBand({ right: text }, pageFooter, width) };
    },
  });
  issues.check();
  return { fit, layout, rows, pages };
}

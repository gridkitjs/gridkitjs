import type { ExportTable } from "@gridkitjs/core";

import { invalidOptionError, type Warnings } from "../errors";
import { measureColumns } from "../layout/columnNeeds";
import {
  fitColumns,
  type FitToWidth,
  type TableFit,
} from "../layout/columnWidths";
import {
  type HeadingKind,
  type HeadingText,
  layOutHeading,
} from "../layout/heading";
import {
  type LaidOutPages,
  layoutPages,
  type PageBands,
} from "../layout/pages";
import {
  createRowLayout,
  type MeasuredRow,
  type RowLayout,
} from "../layout/rowLayout";
import { readTable, type TableRow } from "../layout/tableRows";
import { visitAll, type Work } from "../layout/work";
import type { TextIssues } from "../text/textIssues";
import { createContentReader } from "./cellContent";
import { type CellFunctions, createCells } from "./cells";
import { type ColumnSettings, columnSpec } from "./columnOptions";
import type { ImageRegistry } from "./images";
import type { DrawnCellStyle, DrawnTextStyle, Look } from "./look";
import { createBands, type PageBandInput } from "./pageBands";
import type { PageBox } from "./pageOptions";
import type { Progress } from "./progress";
import type { Titles } from "./titles";

export interface LayoutInput {
  readonly page: PageBox;
  readonly fitToWidth: FitToWidth;
  readonly titles: Titles;
  readonly bands: PageBandInput;
  readonly look: Look;
  readonly functions: CellFunctions;
  readonly settings: ColumnSettings;
  readonly issues: TextIssues;
  readonly warnings: Warnings;
  /** Gets the images that the pages are to have. */
  readonly images: ImageRegistry;
  /** Told of each row twice: when it is read, and when it has its height. */
  readonly progress: Progress;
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
  /** The numbers of the images on the pages, each once. */
  readonly images: readonly number[];
}

function headingTexts(
  { title, subtitle, timestamp }: Titles,
  look: Look,
): readonly HeadingText<DrawnTextStyle>[] {
  const prepare = (kind: HeadingKind, text: string, style: DrawnTextStyle) => {
    const { measurer } = style.typeface;
    return text === ""
      ? []
      : [{ kind, text: measurer.prepare(text, { part: kind }), style }];
  };
  return [
    ...prepare("title", title, look.title),
    ...prepare("subtitle", subtitle, look.subtitle),
    ...prepare("timestamp", timestamp, look.subtitle),
  ];
}

/** The images in the header and the footer of a page, by their numbers. */
export function imagesOf({ header, footer }: PageBands): readonly number[] {
  return [header, footer].flatMap((band) =>
    (band?.images ?? []).map(({ image }) => image),
  );
}

/** Finds a place for everything on the pages, without drawing any of it. */
export function* layOutTable(
  table: ExportTable,
  input: LayoutInput,
): Work<LaidOutTable> {
  const { page, fitToWidth, look, settings, issues, progress } = input;
  const { margin } = page;
  const width = page.width - margin.left - margin.right;
  const { padding } = look;
  if (2 * padding.x >= width) {
    throw invalidOptionError("styles.cellPadding leaves no room for any text.");
  }

  const heading = headingTexts(input.titles, look);
  const cells = createCells({
    look,
    columns: table.columns,
    functions: input.functions,
    readContent: createContentReader(look, input.images, input.warnings),
  });
  const tableRows = yield* readTable(table, {
    ...cells,
    rowCells: (kind, row, index) => {
      progress.advance(1);
      return cells.rowCells(kind, row, index);
    },
    prepare: (text, { typeface }, place) =>
      typeface.measurer.prepare(text, place),
  });
  issues.check();

  const specs = table.columns.map((column) =>
    columnSpec(column, settings.get(column.id)),
  );
  const needs = yield* measureColumns(
    tableRows,
    specs.map(({ keepsLines }) => keepsLines),
  );
  const fit = fitColumns(specs, needs, {
    width,
    padding: padding.x,
    fitToWidth,
  });

  const layout = createRowLayout(fit, {
    padding,
    maxLines: table.columns.map(({ id }) => settings.get(id)?.maxLines),
  });
  const rows: LaidOutRow[] = [];
  yield* visitAll(tableRows, (row) => {
    rows.push({ row, ...layout.measure(row) });
    progress.advance(1);
  });

  const tableImages = [...input.images.images.keys()];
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
    bandsOf: createBands(input.bands, {
      look,
      width,
      images: input.images,
    }),
  });
  issues.check();
  // A band asked for with another number of pages can have had other images.
  const images = new Set([...pages.bands.flatMap(imagesOf), ...tableImages]);
  return { fit, layout, rows, pages, images: [...images] };
}

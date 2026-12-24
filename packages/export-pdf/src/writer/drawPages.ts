import {
  createPageContent,
  type FinishedContent,
  type PageContent,
  type RgbColor,
} from "../document/content";
import type { TableSlice } from "../layout/columnWidths";
import type { HeadingPart } from "../layout/heading";
import type { TablePage } from "../layout/paginate";
import type { PageBands } from "../layout/pages";
import type { PlacedCell } from "../layout/rowLayout";
import type { PlacedLine } from "../layout/text";
import type { LaidOutTable } from "./layOutTable";
import type { DrawnCellStyle, DrawnTextStyle, Look } from "./look";
import type { PageBox } from "./pageOptions";

/**
 * Where a part of a page is that was laid out from its own top left corner,
 * downward: turns its lengths into the page's, which are measured from the
 * bottom left corner, upward.
 */
interface Frame {
  readonly x: (x: number) => number;
  readonly y: (y: number) => number;
  readonly scale: number;
}

/** A frame at the left margin, `top` below the top one. */
function frameAt({ height, margin }: PageBox, top: number, scale = 1): Frame {
  return {
    x: (x) => margin.left + x * scale,
    y: (y) => height - margin.top - top - y * scale,
    scale,
  };
}

function drawLines(
  content: PageContent,
  lines: readonly PlacedLine[],
  { typeface, fontSize, color }: DrawnTextStyle,
  { x, y, scale }: Frame,
): void {
  for (const line of lines) {
    if (line.text === "") continue;
    content.showText({
      font: typeface.pageFont(),
      size: fontSize * scale,
      color,
      x: x(line.x),
      y: y(line.baseline),
      text: typeface.encode(line.text),
      imitate: typeface.imitate,
    });
  }
}

/** A row, or the part of one, on a page. */
interface PlacedRow {
  readonly top: number;
  readonly height: number;
  readonly cells: readonly PlacedCell<DrawnCellStyle>[];
}

/**
 * Fills the backgrounds of a row. Cells beside each other of one colour are
 * filled as one, as readers draw a faint line where two fills meet.
 */
function fillRow(
  content: PageContent,
  { top, height, cells }: PlacedRow,
  { x, y, scale }: Frame,
): void {
  const fills: { color: RgbColor | undefined; left: number; right: number }[] =
    [];
  for (const { box } of cells) {
    const color = box.style.background;
    const right = box.x + box.width;
    const last = fills.at(-1);
    if (last !== undefined && last.color === color) last.right = right;
    else fills.push({ color, left: box.x, right });
  }
  for (const { color, left, right } of fills) {
    if (color === undefined) continue;
    content.fillRectangle(
      {
        x: x(left),
        y: y(top + height),
        width: (right - left) * scale,
        height: height * scale,
      },
      color,
    );
  }
}

function drawRule(
  content: PageContent,
  { top, height }: PlacedRow,
  { width: tableWidth }: TableSlice,
  { width, color }: Look["rule"],
  { x, y }: Frame,
): void {
  const bottom = y(top + height);
  content.strokeLine({
    from: [x(0), bottom],
    to: [x(tableWidth), bottom],
    width,
    color,
  });
}

/** The part of the table that is on a page. */
interface TablePart {
  readonly tablePage: TablePage;
  readonly slice: number;
  /** From the top margin. */
  readonly top: number;
}

/** What is on one page of the document. */
interface PageParts {
  readonly heading: HeadingPart<DrawnTextStyle> | undefined;
  readonly table: TablePart | undefined;
  readonly bands: PageBands;
}

function placeRows(
  { rows, layout }: LaidOutTable,
  { tablePage, slice }: TablePart,
): readonly PlacedRow[] {
  return tablePage.pieces.flatMap(({ row: index, top, height, ranges }) => {
    const own = rows[index];
    if (own === undefined) return [];
    const cells = layout.place(own.row, own, { slice, top, ranges });
    return [{ top, height, cells }];
  });
}

/** Shapes come before all text, which makes a page smallest. */
function drawPage(
  laidOut: LaidOutTable,
  { heading, table, bands: { footer } }: PageParts,
  page: PageBox,
  look: Look,
): FinishedContent {
  const { fit, pages } = laidOut;
  const content = createPageContent();

  const frame = frameAt(page, table?.top ?? 0, fit.scale);
  const rows = table === undefined ? [] : placeRows(laidOut, table);
  const columns = table && fit.slices[table.slice];
  for (const row of rows) fillRow(content, row, frame);
  if (columns !== undefined) {
    for (const row of rows) drawRule(content, row, columns, look.rule, frame);
  }

  const headingFrame = frameAt(page, pages.bodyTop);
  for (const { line, style } of heading?.lines ?? []) {
    drawLines(content, [line], style, headingFrame);
  }
  for (const { cells } of rows) {
    for (const { box, lines } of cells) {
      drawLines(content, lines, box.style, frame);
    }
  }
  if (footer !== undefined) {
    const bodyHeight = page.height - page.margin.top - page.margin.bottom;
    const footerFrame = frameAt(page, bodyHeight - footer.height);
    drawLines(content, footer.lines, look.pageNumber, footerFrame);
  }
  return content.finish();
}

/** What is on each page, in the order the document has them. */
function* partsOf({
  fit,
  pages,
}: LaidOutTable): Generator<Omit<PageParts, "bands">, void> {
  const { headingPages, heading, tablePages, bodyTop, firstTableTop } = pages;
  for (const alone of headingPages) yield { heading: alone, table: undefined };
  for (const [index, tablePage] of tablePages.entries()) {
    const top = index === 0 ? firstTableTop : bodyTop;
    for (const slice of fit.slices.keys()) {
      const isFirst = index === 0 && slice === 0;
      yield {
        heading: isFirst ? heading : undefined,
        table: { tablePage, slice, top },
      };
    }
  }
}

/** Draws the pages one at a time, in the order the document has them. */
export function* drawPages(
  laidOut: LaidOutTable,
  page: PageBox,
  look: Look,
): Generator<FinishedContent, void> {
  let index = 0;
  for (const parts of partsOf(laidOut)) {
    const bands = laidOut.pages.bands[index] ?? {};
    yield drawPage(laidOut, { ...parts, bands }, page, look);
    index += 1;
  }
}

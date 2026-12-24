import {
  createPageContent,
  type FinishedContent,
  type PageContent,
  type RgbColor,
} from "../document/content";
import type { TableSlice } from "../layout/columnWidths";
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

/** What is on one page of the document. */
interface PageParts {
  readonly tablePage: TablePage;
  readonly slice: number;
  readonly bands: PageBands;
  /** Whether it is one of those the title takes room on. */
  readonly isUnderTitle: boolean;
}

function placeRows(
  { rows, layout }: LaidOutTable,
  { tablePage, slice }: PageParts,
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
  table: LaidOutTable,
  parts: PageParts,
  page: PageBox,
  look: Look,
): FinishedContent {
  const { title, fit, pages } = table;
  const { slice, isUnderTitle } = parts;
  const content = createPageContent();

  const top = pages.bodyTop + (isUnderTitle ? title.height : 0);
  const frame = frameAt(page, top, fit.scale);
  const columns = fit.slices[slice];
  const rows = placeRows(table, parts);
  for (const row of rows) fillRow(content, row, frame);
  if (columns !== undefined) {
    for (const row of rows) drawRule(content, row, columns, look.rule, frame);
  }

  if (isUnderTitle && slice === 0) {
    const titleFrame = frameAt(page, pages.bodyTop);
    drawLines(content, title.lines, look.title, titleFrame);
  }
  for (const { cells } of rows) {
    for (const { box, lines } of cells) {
      drawLines(content, lines, box.style, frame);
    }
  }
  const { footer } = parts.bands;
  if (footer !== undefined) {
    const bodyHeight = page.height - page.margin.top - page.margin.bottom;
    const footerFrame = frameAt(page, bodyHeight - footer.height);
    drawLines(content, footer.lines, look.pageNumber, footerFrame);
  }
  return content.finish();
}

/** Draws the pages one at a time, in the order the document has them. */
export function* drawPages(
  table: LaidOutTable,
  page: PageBox,
  look: Look,
): Generator<FinishedContent, void> {
  const { fit, pages } = table;
  let number = 0;
  for (const [index, tablePage] of pages.tablePages.entries()) {
    for (const slice of fit.slices.keys()) {
      const bands = pages.bands[number] ?? {};
      const isUnderTitle = index === 0;
      yield drawPage(
        table,
        { tablePage, slice, bands, isUnderTitle },
        page,
        look,
      );
      number += 1;
    }
  }
}

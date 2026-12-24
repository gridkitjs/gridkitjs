import {
  createPageContent,
  type FinishedContent,
  type PageContent,
  type RgbColor,
} from "../document/content";
import type { HeadingPart } from "../layout/heading";
import { fitImage, type PlacedImage } from "../layout/image";
import type { TablePage } from "../layout/paginate";
import type { PageBands } from "../layout/pages";
import type { PlacedCell } from "../layout/rowLayout";
import type { PlacedLine } from "../layout/text";
import type { ImageLoader } from "./images";
import { imagesOf, type LaidOutTable } from "./layOutTable";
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
      // The space keeps two words apart for whoever copies the text, or has
      // it read aloud.
      text: typeface.encode(line.endsWord ? `${line.text} ` : line.text),
      imitate: typeface.imitate,
    });
  }
}

/** How thick the line under a link is, and how far down, by the text's size. */
const UNDERLINE_WIDTH = 0.05;
const UNDERLINE_DROP = 0.12;

/** Makes a link of a cell that is one, with a line under its text. */
function drawLink(
  content: PageContent,
  { box, lines }: PlacedCell<DrawnCellStyle>,
  { x, y, scale }: Frame,
): void {
  const { link, style } = box;
  if (link === undefined) return;
  const { measurer, fontSize, ascent, descent, color } = style;
  const areas = lines.flatMap((line) => {
    const width = measurer.measure(line.text) * fontSize;
    if (width === 0) return [];
    const under = y(line.baseline + UNDERLINE_DROP * fontSize);
    content.strokeLine({
      from: [x(line.x), under],
      to: [x(line.x + width), under],
      width: UNDERLINE_WIDTH * fontSize * scale,
      color,
    });
    return [
      {
        x: x(line.x),
        y: y(line.baseline - descent * fontSize),
        width: width * scale,
        height: (ascent - descent) * fontSize * scale,
      },
    ];
  });
  if (areas.length > 0) content.addLink({ address: link, areas });
}

/** Draws an image as large as its part of the page allows. */
function drawImage(
  content: PageContent,
  placed: PlacedImage,
  { x, y, scale }: Frame,
  images: ImageLoader,
): void {
  const { image, ...pixels } = images.get(placed.image);
  const { x: left, top, width, height } = fitImage(placed, pixels);
  content.drawImage(image, {
    x: x(left),
    y: y(top + height),
    width: width * scale,
    height: height * scale,
  });
}

/** A row, or the part of one, on a page. */
interface PlacedRow {
  readonly top: number;
  readonly height: number;
  readonly cells: readonly PlacedCell<DrawnCellStyle>[];
}

/** Whether two cells have the same background, or both have none. */
function isSameColor(
  a: RgbColor | undefined,
  b: RgbColor | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.every((channel, index) => channel === b[index]);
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
    if (last !== undefined && isSameColor(last.color, color)) {
      last.right = right;
    } else {
      fills.push({ color, left: box.x, right });
    }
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

/** A line at the side of a cell, as far down as it goes on. */
interface SideLine {
  readonly x: number;
  readonly top: number;
  bottom: number;
}

/** The lines at the sides of cells, each once for all the rows it is in. */
function sideLines(rows: readonly PlacedRow[]): readonly SideLine[] {
  const lines: SideLine[] = [];
  const lastAt = new Map<number, SideLine>();
  for (const { top, height, cells } of rows) {
    const edges = cells.map(({ box }) => box.x + box.width);
    for (const x of [cells[0]?.box.x ?? 0, ...edges]) {
      const place = Math.round(x * 100);
      const last = lastAt.get(place);
      if (last?.bottom === top) {
        last.bottom = top + height;
      } else {
        const line = { x, top, bottom: top + height };
        lines.push(line);
        lastAt.set(place, line);
      }
    }
  }
  return lines;
}

function drawBorders(
  content: PageContent,
  rows: readonly PlacedRow[],
  tableWidth: number,
  { kind, width, color }: Look["borders"],
  { x, y }: Frame,
): void {
  const [first] = rows;
  if (kind === "none" || first === undefined) return;
  const line = (left: number, top: number, right: number, bottom: number) => {
    content.strokeLine({
      from: [x(left), y(top)],
      to: [x(right), y(bottom)],
      width,
      color,
    });
  };
  const across = (at: number) => {
    line(0, at, tableWidth, at);
  };
  if (kind === "all") {
    across(first.top);
    for (const side of sideLines(rows)) {
      line(side.x, side.top, side.x, side.bottom);
    }
  }
  for (const { top, height } of rows) across(top + height);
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
  readonly rows: readonly PlacedRow[];
  readonly bands: PageBands;
}

function placeRows(
  { rows, layout }: LaidOutTable,
  { tablePage, slice }: TablePart,
): readonly PlacedRow[] {
  return tablePage.pieces.flatMap(({ row: index, top, height, ranges }) => {
    const own = rows[index];
    if (own === undefined) return [];
    const cells = layout.place(own.row, own, { slice, top, height, ranges });
    return [{ top, height, cells }];
  });
}

/** The header and the footer of a page, each with its frame and its style. */
function frameBands({ header, footer }: PageBands, page: PageBox, look: Look) {
  const bodyHeight = page.height - page.margin.top - page.margin.bottom;
  const placed = [
    { band: header, top: 0, style: look.pageHeader },
    {
      band: footer,
      top: bodyHeight - (footer?.height ?? 0),
      style: look.pageFooter,
    },
  ];
  return placed.flatMap(({ band, top, style }) =>
    band === undefined ? [] : [{ band, style, frame: frameAt(page, top) }],
  );
}

/** Shapes come before all text, which makes a page smallest. */
function drawPage(
  laidOut: LaidOutTable,
  { heading, table, rows, bands }: PageParts,
  page: PageBox,
  look: Look,
  images: ImageLoader,
): FinishedContent {
  const { fit, pages } = laidOut;
  const content = createPageContent();

  const frame = frameAt(page, table?.top ?? 0, fit.scale);
  const columns = table && fit.slices[table.slice];
  for (const row of rows) fillRow(content, row, frame);
  drawBorders(content, rows, columns?.width ?? 0, look.borders, frame);
  for (const { cells } of rows) {
    for (const cell of cells) {
      drawLink(content, cell, frame);
      if (cell.image !== undefined) {
        drawImage(content, cell.image, frame, images);
      }
    }
  }
  const framedBands = frameBands(bands, page, look);
  for (const { band, frame: own } of framedBands) {
    for (const image of band.images) drawImage(content, image, own, images);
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
  for (const { band, style, frame: own } of framedBands) {
    drawLines(content, band.lines, style, own);
  }
  return content.finish();
}

/** What is on each page, in the order the document has them. */
function* partsOf({
  fit,
  pages,
}: LaidOutTable): Generator<Pick<PageParts, "heading" | "table">, void> {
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

/** The images of rows, by their numbers. */
function imagesIn(rows: readonly PlacedRow[]): readonly number[] {
  return rows.flatMap(({ cells }) =>
    cells.flatMap(({ image }) => (image === undefined ? [] : [image.image])),
  );
}

/**
 * Draws the pages one at a time, in the order the document has them, each once
 * its images are loaded.
 */
export async function* drawPages(
  laidOut: LaidOutTable,
  page: PageBox,
  look: Look,
  images: ImageLoader,
): AsyncGenerator<FinishedContent, void> {
  let index = 0;
  for (const parts of partsOf(laidOut)) {
    const { table } = parts;
    const rows = table === undefined ? [] : placeRows(laidOut, table);
    const bands = laidOut.pages.bands[index] ?? {};
    await images.load([...imagesOf(bands), ...imagesIn(rows)]);
    yield drawPage(laidOut, { ...parts, rows, bands }, page, look, images);
    index += 1;
  }
}

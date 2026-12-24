import { tableTooWideError } from "../errors";
import type { ColumnNeeds, TableNeeds } from "./columnNeeds";

/** The width an app asks for, in points. */
export type ColumnWidth =
  /** As the grid shows it, and wider if there is room. */
  | { readonly kind: "grid"; readonly points: number }
  | { readonly kind: "fixed"; readonly points: number }
  /** A share of the page, from 0 to 1. */
  | { readonly kind: "share"; readonly share: number }
  /** As wide as its widest line. */
  | { readonly kind: "auto" }
  /** The room the other columns leave. */
  | { readonly kind: "fill" };

export interface ColumnSpec {
  readonly width: ColumnWidth;
  readonly minWidth: number;
  /** Makes the column wide enough for its lines not to wrap. */
  readonly keepsLines: boolean;
  /**
   * Whether it is on every page when the table splits across several. The
   * first column is, if no column says so.
   */
  readonly repeats: boolean | undefined;
}

/** What to do with a table that is too wide for a page. */
export type FitToWidth = boolean | "auto";

export interface PageWidth {
  /** The room for the table, in points. */
  readonly width: number;
  /** On each side of a cell's text. */
  readonly padding: number;
  readonly fitToWidth: FitToWidth;
}

export interface SliceColumn {
  /** Which of the table's columns it is. */
  readonly index: number;
  /** From the table's left edge. */
  readonly x: number;
  readonly width: number;
  /** Whether an earlier page across has it too. */
  readonly isRepeated: boolean;
}

/** The columns of one page across. */
export interface TableSlice {
  readonly columns: readonly SliceColumn[];
  readonly width: number;
}

/** How a table fits the width of its pages. */
export interface TableFit {
  /**
   * What the table is drawn at. Everything about the table, these widths
   * included, is laid out at its full size and scaled when it is drawn.
   */
  readonly scale: number;
  /** One, unless the table is split across pages. */
  readonly slices: readonly TableSlice[];
}

/** The words a column is made wide enough for are no wider than this. */
const WIDEST_WORD = 96;

/** The smallest text a table is scaled to without and with being told to. */
const READABLE_FONT = 6;
const SMALLEST_FONT = 4;

/** Sums of widths can miss the page's by their last digits. */
const TOLERANCE = 1e-6;

/** A column's narrowest and its wanted width. */
interface ColumnRange {
  readonly index: number;
  readonly floor: number;
  readonly preferred: number;
  /** Decides who takes the room that is left. */
  readonly kind: ColumnWidth["kind"];
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function rangeOf(
  { width, minWidth, keepsLines }: ColumnSpec,
  needs: ColumnNeeds,
  index: number,
  page: PageWidth,
): ColumnRange {
  const range = (floor: number, preferred: number): ColumnRange => ({
    index,
    kind: width.kind,
    floor: Math.min(floor, page.width),
    preferred: Math.min(Math.max(floor, preferred), page.width),
  });
  // Never too narrow for a character, which would be drawn over the next cell.
  const given = (points: number) => {
    const character = needs.character + 2 * page.padding;
    const asked = Math.max(points, minWidth, character);
    return range(asked, asked);
  };

  const line = needs.line + 2 * page.padding;
  const word = Math.min(needs.word, WIDEST_WORD) + 2 * page.padding;
  const floor = Math.max(minWidth, word, keepsLines ? line : 0);
  switch (width.kind) {
    case "fixed":
      return given(width.points);
    case "share":
      return given(width.share * page.width);
    case "auto":
      return range(floor, line);
    case "fill":
      return range(floor, floor);
    case "grid":
      return range(floor, width.points);
  }
}

/** Takes the same share of what each width has above its floor. */
function shrink(
  widths: readonly number[],
  floors: readonly number[],
  room: number,
): readonly number[] {
  const least = sum(floors);
  const kept = Math.max(0, (room - least) / (sum(widths) - least));
  return widths.map((width, index) => {
    const floor = floors[index] ?? 0;
    return floor + (width - floor) * kept;
  });
}

/**
 * Hands the room that is left to the columns that take it: `"fill"` ones in
 * equal parts, or without any the grid's in proportion to their widths.
 */
function grow(
  columns: readonly ColumnRange[],
  room: number,
): readonly number[] {
  const left = Math.max(0, room - sum(columns.map((c) => c.preferred)));
  const filling = columns.filter(({ kind }) => kind === "fill").length;
  const growing = sum(
    columns.filter(({ kind }) => kind === "grid").map((c) => c.preferred),
  );
  return columns.map(({ kind, preferred }) => {
    if (kind === "fill") return preferred + left / filling;
    return kind === "grid" && filling === 0 && growing > 0
      ? preferred + (left * preferred) / growing
      : preferred;
  });
}

/** Widths for columns whose floors fit in the room. */
function widthsWithin(
  columns: readonly ColumnRange[],
  room: number,
): readonly number[] {
  const preferred = columns.map((column) => column.preferred);
  return sum(preferred) <= room + TOLERANCE
    ? grow(columns, room)
    : shrink(
        preferred,
        columns.map((column) => column.floor),
        room,
      );
}

function toSlice(
  columns: readonly ColumnRange[],
  widths: readonly number[],
  isRepeated: (column: ColumnRange) => boolean,
): TableSlice {
  let x = 0;
  const placed = columns.map((column, position) => {
    const width = widths[position] ?? 0;
    const at = {
      index: column.index,
      x,
      width,
      isRepeated: isRepeated(column),
    };
    x += width;
    return at;
  });
  return { columns: placed, width: x };
}

const NEVER = () => false;

/** The columns each page of a split table has, by the app's word. */
function repeatedColumns(
  columns: readonly ColumnRange[],
  specs: readonly ColumnSpec[],
  room: number,
): readonly ColumnRange[] {
  const asked = columns.filter(({ index }) => specs[index]?.repeats === true);
  const repeated =
    asked.length > 0
      ? asked
      : columns.slice(0, specs[0]?.repeats === false ? 0 : 1);
  const taken = sum(repeated.map((column) => column.floor));
  return taken > room / 2 ? repeated.slice(0, 1) : repeated;
}

/**
 * Fills pages with columns from left to right, each page starting with the
 * repeated ones. A column with no room beside those is on a page without them.
 */
function split(
  columns: readonly ColumnRange[],
  repeated: readonly ColumnRange[],
  room: number,
): readonly TableSlice[] {
  const pages: ColumnRange[][] = [];
  let page = [...repeated];
  const fits = (added: ColumnRange) =>
    sum([...page, added].map((column) => column.floor)) <= room + TOLERANCE;

  for (const column of columns) {
    if (repeated.includes(column)) continue;
    if (!fits(column)) {
      pages.push(page);
      page = [...repeated];
      if (!fits(column)) page = [];
    }
    page.push(column);
  }
  pages.push(page);

  return pages.map((onPage, index) =>
    toSlice(
      onPage,
      widthsWithin(onPage, room),
      (column) => index > 0 && repeated.includes(column),
    ),
  );
}

/**
 * Scales a table to one page. Past the smallest text that can be read at all,
 * its columns get narrower than their words, but never than a character.
 */
function squeeze(
  columns: readonly ColumnRange[],
  { columns: needs, smallestFont }: TableNeeds,
  page: PageWidth,
): TableFit {
  const floors = columns.map((column) => column.floor);
  const scale = Math.max(
    page.width / sum(floors),
    Math.min(1, SMALLEST_FONT / smallestFont),
  );
  const room = page.width / scale;
  const least = floors.map((floor, index) =>
    Math.min(floor, (needs[index]?.character ?? 0) + 2 * page.padding),
  );
  if (sum(least) > room + TOLERANCE) {
    throw tableTooWideError(columns.length);
  }
  const widths =
    sum(floors) <= room + TOLERANCE ? floors : shrink(floors, least, room);
  return { scale, slices: [toSlice(columns, widths, NEVER)] };
}

/**
 * Settles how wide each column is. The table fills the page if it has a
 * column that may grow, and is narrower than the page otherwise.
 */
export function fitColumns(
  specs: readonly ColumnSpec[],
  needs: TableNeeds,
  page: PageWidth,
): TableFit {
  const columns = specs.map((spec, index) =>
    rangeOf(
      spec,
      needs.columns[index] ?? { line: 0, word: 0, character: 0 },
      index,
      page,
    ),
  );
  const floor = sum(columns.map((column) => column.floor));
  if (floor <= page.width + TOLERANCE) {
    const widths = widthsWithin(columns, page.width);
    return { scale: 1, slices: [toSlice(columns, widths, NEVER)] };
  }
  const isReadable = (needs.smallestFont * page.width) / floor >= READABLE_FONT;
  return page.fitToWidth === true || (page.fitToWidth === "auto" && isReadable)
    ? squeeze(columns, needs, page)
    : {
        scale: 1,
        slices: split(
          columns,
          repeatedColumns(columns, specs, page.width),
          page.width,
        ),
      };
}

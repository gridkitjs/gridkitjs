import { lineTooHighError } from "../errors";
import type { CellPadding, LineRange, LineStack } from "./rowLayout";
import type { RowKind } from "./tableRows";
import { visitAll, type Work } from "./work";

/** A row on its way to a page. */
export interface FlowRow {
  readonly kind: RowKind;
  readonly height: number;
}

/** A table's rows, the column names first if it has them. */
export interface TableFlow {
  readonly rows: readonly FlowRow[];
  /** The lines of a row's cells, for a row that is cut. */
  readonly stacksOf: (row: number) => readonly LineStack[];
  readonly padding: CellPadding;
}

/** How high the room for the table is, at the table's own scale. */
export interface PageRoom {
  /** On the first page, which the title takes a part of. */
  readonly first: number;
  readonly others: number;
}

/** A row on a page, or what of it is there. */
export interface RowPiece {
  /** Its place in `TableFlow.rows`. */
  readonly row: number;
  /** From the top of the room for the table. */
  readonly top: number;
  /** Less than the row's own if an image in it had to be made smaller. */
  readonly height: number;
  /** Whether it is the column names, on a page after their first. */
  readonly isRepeated: boolean;
  /** The lines of each cell here, for a row that is on several pages. */
  readonly ranges?: readonly LineRange[];
}

/** The rows of a page down. A split table has a page across for each slice. */
export interface TablePage {
  readonly pieces: readonly RowPiece[];
}

/**
 * Rows that stay on one page: group headers, the row after them, and the
 * summaries and total after that. Only `core` has to be cut if they are
 * higher than a page.
 */
interface Block {
  readonly start: number;
  readonly core: number;
  readonly end: number;
}

/** The names of the columns repeat unless they take more of a page. */
const HIGHEST_HEADER = 1 / 3;

/** How many lines of a row have to fit for it to start on a page. */
const FIRST_LINES = 3;

/** Sums of heights can miss a page's by their last digits. */
const TOLERANCE = 1e-6;

/** Whether a row belongs with the one after it. */
function leads(kind: RowKind): boolean {
  return kind === "header" || kind === "group";
}

/** Whether a row belongs with the one before it. */
function follows(kind: RowKind): boolean {
  return kind === "groupSummary" || kind === "total";
}

/** The block that starts at a row. */
function blockAt(rows: readonly FlowRow[], start: number): Block {
  const isAt = (row: number, belongs: (kind: RowKind) => boolean) => {
    const kind = rows[row]?.kind;
    return kind !== undefined && belongs(kind);
  };
  let end = start;
  while (isAt(end, leads)) end += 1;
  if (isAt(end, (kind) => kind === "data")) end += 1;
  const core = Math.max(start, end - 1);
  while (isAt(end, follows)) end += 1;
  return { start, core, end };
}

/** The lines of a row that are on no page yet. */
function createRemainder(stacks: readonly LineStack[], padding: CellPadding) {
  let taken: readonly number[] = stacks.map(() => 0);
  const lineHeight = Math.max(
    0,
    ...stacks.filter(({ count }) => count > 1).map((stack) => stack.lineHeight),
  );

  const heightOf = (ranges: readonly LineRange[]) =>
    2 * padding.y +
    Math.max(
      0,
      ...ranges.map(
        ({ from, to }, cell) => (to - from) * (stacks[cell]?.lineHeight ?? 0),
      ),
    );

  const startHeight = heightOf(
    stacks.map(({ count }) => ({ from: 0, to: Math.min(count, FIRST_LINES) })),
  );

  const rangesWithin = (height: number) =>
    stacks.map((stack, cell): LineRange => {
      const from = taken[cell] ?? 0;
      const room = height - 2 * padding.y + TOLERANCE;
      const fitting = Math.max(0, Math.floor(room / stack.lineHeight));
      return { from, to: Math.min(stack.count, from + fitting) };
    });

  const take = (height: number) => {
    const ranges = rangesWithin(height);
    taken = ranges.map(({ to }) => to);
    return { ranges, height: heightOf(ranges) };
  };

  return {
    /** The highest of the lines that have another one next to them. */
    lineHeight,
    /** What its first lines take. */
    startHeight,
    height: () => heightOf(rangesWithin(Infinity)),
    isLeft: () => stacks.some(({ count }, cell) => count > (taken[cell] ?? 0)),
    /** All the lines that are left. */
    takeRest: () => take(Infinity),
    /** The next lines that fit in a height, or `undefined` if none does. */
    takeSome: (height: number) =>
      rangesWithin(height).some(({ from, to }) => to > from)
        ? take(height)
        : undefined,
  };
}

type Remainder = ReturnType<typeof createRemainder>;

/**
 * Puts rows on pages. A block moves to the next page when it does not fit.
 * In one higher than a page, the row between its headers and its summaries is
 * cut between lines, so that neither is on a page without a part of it.
 */
export function* paginate(
  { rows, stacksOf, padding }: TableFlow,
  room: PageRoom,
): Work<readonly TablePage[]> {
  let pieces: RowPiece[] = [];
  const pages: TablePage[] = [{ pieces }];
  let top = 0;

  const [first] = rows;
  const header =
    first?.kind === "header" && first.height <= room.others * HIGHEST_HEADER
      ? first
      : undefined;
  const headerHeight = header?.height ?? 0;
  const pageHeight = room.others - headerHeight;

  const roomLeft = () =>
    (pages.length === 1 ? room.first : room.others) -
    (pieces.length === 0 ? headerHeight : top);
  /** Whether a new page would have no more room than this one. */
  const isWhole = () =>
    pieces.length === 0 && roomLeft() >= pageHeight - TOLERANCE;
  const fits = (height: number) => height <= roomLeft() + TOLERANCE;

  const startPage = () => {
    pieces = [];
    pages.push({ pieces });
    top = 0;
  };

  /** Column names come with the first row of a page, never without one. */
  const putHeader = () => {
    if (header === undefined || pieces.length > 0) return;
    const isRepeated = pages.some((page) => page.pieces.length > 0);
    pieces.push({ row: 0, top: 0, height: header.height, isRepeated });
    top = header.height;
  };

  const put = (row: number, height: number, ranges?: readonly LineRange[]) => {
    putHeader();
    pieces.push({
      row,
      top,
      height,
      isRepeated: false,
      ...(ranges === undefined ? {} : { ranges }),
    });
    top += height;
  };

  /** A row's cells, with images no higher than a page has room for. */
  const remainderOf = (row: number) => {
    const most = pageHeight - 2 * padding.y;
    const stacks = stacksOf(row).map((stack) =>
      stack.isImage === true && most > 0
        ? { ...stack, lineHeight: Math.min(stack.lineHeight, most) }
        : stack,
    );
    return createRemainder(stacks, padding);
  };
  const heightOf = (row: number) => {
    const height = rows[row]?.height ?? 0;
    return height > pageHeight ? remainderOf(row).height() : height;
  };
  const heightBetween = (start: number, end: number) => {
    let height = 0;
    for (let row = start; row < end; row += 1) height += heightOf(row);
    return height;
  };

  /** What to put here of a row that goes on, `undefined` if it ends here. */
  const nextPiece = (rest: Remainder, after: number) => {
    const height = rest.height();
    if (fits(height + after)) return undefined;
    // Only what comes after is in the way of the row ending here, so a line
    // is left to go to the next page with it, if there are two.
    if (fits(height)) return rest.takeSome(height - rest.lineHeight);
    const piece = rest.takeSome(roomLeft());
    // A row starts where some of it fits, so no other page has the room.
    if (piece === undefined) throw lineTooHighError();
    return piece;
  };

  /**
   * Puts a row on as many pages as it takes. `after` is the height of what
   * has to be on its last page with it.
   */
  const cut = (row: number, after: number) => {
    const rest = remainderOf(row);
    if (!fits(rest.startHeight) && !isWhole()) startPage();
    for (let isCut = false; rest.isLeft(); isCut = true) {
      if (isCut) startPage();
      const piece = nextPiece(rest, after) ?? rest.takeRest();
      put(row, piece.height, isCut || rest.isLeft() ? piece.ranges : undefined);
    }
  };

  /** Puts a row on one page, if there is one it fits. */
  const putWhole = (row: number) => {
    const height = heightOf(row);
    if (height > pageHeight + TOLERANCE) {
      cut(row, 0);
      return;
    }
    if (!fits(height)) startPage();
    put(row, height);
  };

  const putBlock = ({ start, core, end }: Block) => {
    const height = heightBetween(start, end);
    if (!fits(height) && height <= pageHeight + TOLERANCE) startPage();
    if (fits(height)) {
      for (let row = start; row < end; row += 1) put(row, heightOf(row));
      return;
    }

    const before = heightBetween(start, core);
    const begins = before + remainderOf(core).startHeight;
    if (!fits(begins) && !isWhole()) startPage();
    for (let row = start; row < core; row += 1) putWhole(row);
    cut(core, heightBetween(core + 1, end));
    for (let row = core + 1; row < end; row += 1) putWhole(row);
  };

  let next = header === undefined ? 0 : 1;
  yield* visitAll(rows, (_, row) => {
    if (row < next) return;
    const block = blockAt(rows, row);
    putBlock(block);
    next = block.end;
  });

  if (header !== undefined && pieces.length === 0) {
    if (!fits(0)) startPage();
    putHeader();
  }
  return pages;
}

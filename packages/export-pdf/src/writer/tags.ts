import type { Marking, Rectangle } from "../document/content";
import type { StructureElement, StructureTree } from "../document/structure";
import type { SliceColumn } from "../layout/columnWidths";
import type { HeadingKind } from "../layout/heading";
import type { RowPiece } from "../layout/paginate";
import type { CellBox } from "../layout/rowLayout";
import type { RowKind } from "../layout/tableRows";

/** What a cell is to those who have it read aloud. */
export interface CellTags {
  /** What its text is marked as. */
  readonly text: Marking;
  /** The cell itself, missing for one that is there a second time. */
  readonly cell?: StructureElement | undefined;
  /** What its text is, if it leads somewhere. */
  readonly link?: StructureElement | undefined;
}

/** A row, or the part of one, on a page. */
export interface RowOnPage<Cell> {
  /** Its place in the table, the column names included. */
  readonly row: number;
  readonly kind: RowKind;
  /** Whether it is the column names, on a page after their first. */
  readonly isRepeated: boolean;
  readonly cells: readonly Cell[];
}

/** A cell on a page, with what it is. */
export interface TaggedCell<Cell> {
  readonly cell: Cell;
  readonly tags: CellTags;
}

/**
 * Makes the structure of a document as its pages are drawn. Ask about what is
 * on a page in the order it is read.
 */
export interface Tagger {
  readonly heading: (kind: HeadingKind) => Marking;
  /** Starts a page down, before any of its rows, on each page across. */
  readonly startTablePage: (pieces: readonly RowPiece[]) => void;
  /** What each cell of a row is. `columns` are those of the page. */
  readonly row: <Cell extends { readonly box: CellBox }>(
    row: RowOnPage<Cell>,
    columns: readonly SliceColumn[],
  ) => readonly TaggedCell<Cell>[];
  /** What the image in a cell is. `alt` says what it shows. */
  readonly image: (tags: CellTags, alt: string, box: Rectangle) => Marking;
}

/** What is on a page for its looks alone, such as fills and lines. */
export const DECORATION: Marking = { kind: "artifact", type: "Layout" };

/** What a page has of the table that was read on an earlier one. */
const REPEATED: Marking = { kind: "artifact", type: "Pagination" };

export const PAGE_HEADER: Marking = { ...REPEATED, subtype: "Header" };
export const PAGE_FOOTER: Marking = { ...REPEATED, subtype: "Footer" };

/**
 * How many cells a table gets before a new page starts another. Some readers
 * load all of a table for every page that has a part of it.
 */
const MOST_CELLS = 20_000;

/** What of a box its cell depends on. */
type CellPlaceInRow = Pick<CellBox, "column" | "span" | "isLabel" | "link">;

interface OpenTable {
  readonly element: StructureElement;
  /** For the column names, if it has them. */
  readonly head: StructureElement | undefined;
  /** For all rows but the names and the total. There may be none. */
  readonly body: StructureElement;
  cellCount: number;
}

/** A row that a page across, or the next page down, may have more of. */
interface OpenRow {
  readonly element: StructureElement;
  /** By the first column of each. */
  readonly cells: Map<number, CellTags>;
}

const contentOf = (element: StructureElement): Marking => ({
  kind: "element",
  element,
});

/**
 * The cell for the columns that a repeated label covers and no earlier page
 * across has, so that the row has as many as the others.
 */
function coveredBy(
  { column, span }: CellBox,
  columns: readonly SliceColumn[],
): CellPlaceInRow | undefined {
  const start = columns.findIndex(({ index }) => index === column);
  const covered = columns
    .slice(start, start + span)
    .filter(({ isRepeated }) => !isRepeated);
  const [first] = covered;
  return (
    first && {
      column: first.index,
      span: covered.length,
      isLabel: false,
      link: undefined,
    }
  );
}

/** `hasNames` is whether the table has a row of column names. */
export function createTagger(
  structure: StructureTree,
  { hasNames }: { readonly hasNames: boolean },
): Tagger {
  const headings = new Map<HeadingKind, Marking>();
  const rows = new Map<number, OpenRow>();
  let table: OpenTable | undefined;
  /** Whether the page down is the first one of `table`. */
  let isFirstPage = false;

  const openRow = (
    { element, head, body }: OpenTable,
    row: number,
    kind: RowKind,
  ): OpenRow => {
    let section = body;
    if (kind === "header") section = head ?? body;
    if (kind === "total") section = structure.add(element, "TFoot");
    const own = { element: structure.add(section, "TR"), cells: new Map() };
    rows.set(row, own);
    return own;
  };

  /** The cell of a row in a box, which an earlier page may have begun. */
  const cellAt = (
    { element, cells }: OpenRow,
    kind: RowKind,
    { column, span, isLabel, link }: CellPlaceInRow,
  ): CellTags => {
    const known = cells.get(column);
    if (known !== undefined) return known;
    const cell =
      isLabel || kind === "header"
        ? structure.add(element, "TH", {
            scope: isLabel ? "Row" : "Column",
            columnSpan: span,
          })
        : structure.add(element, "TD", { columnSpan: span });
    const ownLink =
      link === undefined ? undefined : structure.add(cell, "Link");
    const tags = { text: contentOf(ownLink ?? cell), cell, link: ownLink };
    cells.set(column, tags);
    if (table !== undefined) table.cellCount += 1;
    return tags;
  };

  return {
    heading: (kind) => {
      const known = headings.get(kind);
      if (known !== undefined) return known;
      const type = kind === "title" ? "H1" : "P";
      const marking = contentOf(structure.add(structure.root, type));
      headings.set(kind, marking);
      return marking;
    },

    startTablePage: (pieces) => {
      // A table without columns is nothing to be told of.
      if (pieces.length === 0) return;
      const first = pieces.find(({ isRepeated }) => !isRepeated)?.row;
      for (const [row, { element }] of rows) {
        // The first row of a page may have started on the page before.
        if (row === first) continue;
        structure.close(element);
        rows.delete(row);
      }
      const canStart = rows.size === 0 && (pieces[0]?.row === 0 || !hasNames);
      isFirstPage =
        table === undefined || (table.cellCount >= MOST_CELLS && canStart);
      if (!isFirstPage) return;
      if (table !== undefined) structure.close(table.element);
      const element = structure.add(structure.root, "Table");
      table = {
        element,
        head: hasNames ? structure.add(element, "THead") : undefined,
        body: structure.add(element, "TBody"),
        cellCount: 0,
      };
    },

    row: ({ row, kind, isRepeated, cells }, columns) => {
      if (table === undefined) throw new Error("A row is on no table page.");
      if (isRepeated && !isFirstPage) {
        return cells.map((cell) => ({ cell, tags: { text: REPEATED } }));
      }
      const own = rows.get(row) ?? openRow(table, row, kind);
      const tagsOf = (box: CellBox): CellTags => {
        if (!box.isRepeated) return cellAt(own, kind, box);
        const covered = coveredBy(box, columns);
        if (covered !== undefined) cellAt(own, kind, covered);
        return { text: REPEATED, link: own.cells.get(box.column)?.link };
      };
      return cells.map((cell) => ({ cell, tags: tagsOf(cell.box) }));
    },

    image: ({ text, cell }, alt, box) => {
      if (cell === undefined) return text;
      if (alt === "") return DECORATION;
      return contentOf(
        structure.add(cell, "Figure", { alternative: alt, box }),
      );
    },
  };
}

import type { ExportCell, ExportRow, ExportTable } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { measureColumns } from "./columnNeeds";
import { type ColumnSpec, type ColumnWidth, fitColumns } from "./columnWidths";
import { type LaidOutPages, layoutPages } from "./pages";
import type { RowPiece } from "./paginate";
import { createRowLayout, type PlacedCell } from "./rowLayout";
import { readTable, type TableReader, type TableRow } from "./tableRows";
import { finish, PLAIN, readerOf } from "./testing";

const PADDING = { x: 4, y: 2 };
const TOLERANCE = 1e-6;

/** Makes the same choices for the same seed, so that a failure comes back. */
function createChoices(seed: number) {
  let state = seed * 7919 + 1;
  const below = (limit: number) => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
  return { below, chance: (percent: number) => below(100) < percent };
}

type Choices = ReturnType<typeof createChoices>;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

function makeText({ below, chance }: Choices, words: number): string {
  if (chance(15)) return "";
  return Array.from({ length: 1 + below(words) }, () => {
    const length = 1 + below(chance(5) ? 40 : 8);
    return Array.from({ length }, () => ALPHABET[below(26)]).join("");
  }).join(chance(10) ? "\n" : " ");
}

function makeTable(choices: Choices): ExportTable {
  const { below, chance } = choices;
  const columnCount = 1 + below(chance(30) ? 30 : 6);
  const cells = (words: number, filled = 100): readonly ExportCell[] =>
    Array.from({ length: columnCount }, () => {
      const text = chance(filled) ? makeText(choices, words) : "";
      return { value: text, text };
    });

  const depth = below(4);
  const rows: ExportRow[] = [];
  const addGroup = (level: number) => {
    if (level === depth) {
      for (let left = 1 + below(6); left > 0; left -= 1) {
        const words = chance(4) ? 400 : 5;
        const rowId = String(rows.length);
        rows.push({ kind: "data", rowId, cells: cells(words) });
      }
      return;
    }
    for (let left = 1 + below(3); left > 0; left -= 1) {
      const label = `group ${makeText(choices, 4)}`;
      const groupId = String(rows.length);
      const own = { level, groupId, label, count: 0, cells: cells(2, 20) };
      rows.push({ kind: "group", ...own });
      addGroup(level + 1);
      if (chance(50)) {
        rows.push({ kind: "groupSummary", level, cells: cells(2, 40) });
      }
    }
  };
  if (chance(95)) addGroup(0);

  return {
    columns: Array.from({ length: columnCount }, (_, index) => ({
      id: String(index),
      header: makeText(choices, 3),
      type: "string",
      alignment: "left",
      width: 20 + below(200),
    })),
    header: chance(85),
    rows,
    footer: chance(50) ? { kind: "total", cells: cells(2, 50) } : null,
  };
}

function makeWidth({ below }: Choices, points: number): ColumnWidth {
  const kinds: readonly ColumnWidth[] = [
    { kind: "grid", points },
    { kind: "grid", points },
    { kind: "fixed", points },
    { kind: "share", share: (1 + below(9)) / 10 },
    { kind: "auto" },
    { kind: "fill" },
  ];
  return kinds[below(kinds.length)] ?? { kind: "auto" };
}

/** A cell as it was laid out, on a page of the document. */
interface Drawn {
  readonly page: number;
  readonly row: number;
  /** What of its row is on the page. */
  readonly piece: RowPiece;
  readonly isRepeated: boolean;
  readonly cell: PlacedCell;
}

interface LaidOut extends LaidOutPages {
  readonly rows: readonly TableRow[];
  readonly drawn: readonly Drawn[];
  readonly room: { readonly width: number; readonly height: number };
  readonly headingSpace: number;
}

function layOut(seed: number): LaidOut {
  const choices = createChoices(seed);
  const { below, chance } = choices;
  const table = makeTable(choices);
  const width = 200 + below(500);
  const height = 200 + below(400);
  const headingHeight = below(120);

  const reader = readerOf(table.columns, (kind) => ({
    ...PLAIN,
    fontSize: kind === "header" ? 12 : chance(5) ? 18 : 8,
    lineHeight: 1.25,
    alignment: (["left", "center", "right"] as const)[below(3)] ?? "left",
    verticalAlignment:
      (["top", "middle", "bottom"] as const)[below(3)] ?? "top",
  }));
  let imageCount = 0;
  /** An image in a cell of data, now and then one higher than any page. */
  const withImages: TableReader["rowCells"] = (kind, row, index) =>
    reader.rowCells(kind, row, index).map((cell) => {
      if (kind !== "data" || !chance(4)) return cell;
      const image = {
        alt: "",
        image: imageCount++,
        width: chance(50) ? 5 + below(150) : undefined,
        height: chance(20) ? 2000 : 5 + below(90),
      };
      return { ...cell, text: "", image };
    });
  const rows = finish(readTable(table, { ...reader, rowCells: withImages }));
  const specs = table.columns.map((column): ColumnSpec => ({
    width: makeWidth(choices, column.width),
    minWidth: chance(20) ? below(100) : 0,
    keepsLines: chance(30),
    repeats: chance(10) ? chance(50) : undefined,
  }));
  const needs = finish(
    measureColumns(
      rows,
      specs.map(({ keepsLines }) => keepsLines),
    ),
  );
  const fit = fitColumns(specs, needs, {
    width,
    padding: PADDING.x,
    fitToWidth: chance(50) ? "auto" : false,
  });
  const layout = createRowLayout(fit, { padding: PADDING, maxLines: [] });
  const measured = rows.map((row) => layout.measure(row));
  const pages = finish(
    layoutPages({
      flow: {
        rows: rows.map(({ kind }, index) => ({
          kind,
          height: measured[index]?.height ?? 0,
        })),
        stacksOf: (index) => {
          const row = rows[index];
          const own = measured[index];
          return row && own ? layout.stacksOf(row, own) : [];
        },
        padding: PADDING,
      },
      scale: fit.scale,
      sliceCount: fit.slices.length,
      height,
      headingFor: () => [{ lines: [], height: headingHeight }],
      bandsOf: () => ({}),
    }),
  );

  const drawn = pages.tablePages.flatMap(({ pieces }, down) =>
    fit.slices.flatMap((_, slice) =>
      pieces.flatMap((piece) => {
        const { row: index, top, height, ranges, isRepeated } = piece;
        const row = rows[index];
        const own = measured[index];
        if (row === undefined || own === undefined) return [];
        const at = { slice, top, height, ranges };
        return layout.place(row, own, at).map((cell) => ({
          page: down * fit.slices.length + slice,
          row: index,
          piece,
          isRepeated: isRepeated || cell.box.isRepeated,
          cell,
        }));
      }),
    ),
  );
  return {
    ...pages,
    rows,
    drawn,
    room: { width: width / fit.scale, height: height / fit.scale },
    headingSpace: pages.firstTableTop / fit.scale,
  };
}

const withoutSpaces = (text: string) => text.replace(/\s/g, "");

/** What each cell of a table has to read, by row and column. */
function expectedTexts(
  rows: readonly TableRow[],
  drawn: readonly Drawn[],
): ReadonlyMap<string, string> {
  const labelColumns = new Map(
    drawn
      .filter(({ cell }) => cell.box.slice === 0)
      .toReversed()
      .map(({ row, cell }) => [row, cell.box.column]),
  );
  return new Map(
    rows.flatMap(({ cells, label }, row) =>
      cells.flatMap(({ text }, column): [string, string][] => {
        const isLabel = label !== undefined && column === labelColumns.get(row);
        const own = withoutSpaces(
          isLabel ? (label.cells[column]?.text ?? "") : text,
        );
        return own === "" ? [] : [[`${String(row)}/${String(column)}`, own]];
      }),
    ),
  );
}

/** What a row takes on all of its pages. */
function heightOf(pages: LaidOut["tablePages"], row: number): number {
  return pages
    .flatMap(({ pieces }) => pieces)
    .filter((piece) => piece.row === row && !piece.isRepeated)
    .reduce((total, { height }) => total + height, 0);
}

describe("tables of every shape", () => {
  const TABLES = Array.from({ length: 200 }, (_, seed) => ({
    seed,
    ...layOut(seed),
  }));

  test("have each cell's text once, and in order", () => {
    let split = 0;
    let cut = 0;
    for (const { seed, rows, drawn, tablePages, bands } of TABLES) {
      const found = new Map<string, string>();
      for (const { row, isRepeated, cell } of drawn) {
        const text = cell.lines.map((line) => line.text).join("");
        if (isRepeated || text === "") continue;
        const key = `${String(row)}/${String(cell.box.column)}`;
        found.set(key, (found.get(key) ?? "") + withoutSpaces(text));
      }
      expect(found, `seed ${String(seed)}`).toEqual(expectedTexts(rows, drawn));

      const order = tablePages.flatMap(({ pieces }) =>
        pieces.filter((piece) => !piece.isRepeated).map(({ row }) => row),
      );
      expect(order).toEqual(order.toSorted((a, b) => a - b));
      expect(new Set(order).size).toBe(rows.length);
      if (bands.length > tablePages.length) split += 1;
      if (order.length > rows.length) cut += 1;
    }
    // The test is only worth something if there are such tables.
    expect(split).toBeGreaterThan(20);
    expect(cut).toBeGreaterThan(20);
  });

  test("have each image once, whole and as high as it can be", () => {
    let smaller = 0;
    for (const { seed, rows, drawn, room } of TABLES) {
      const own = rows.flatMap(({ cells }) =>
        cells.flatMap(({ image }) => (image === undefined ? [] : [image])),
      );
      const found = drawn.flatMap(({ isRepeated, cell: { image } }) =>
        image === undefined || isRepeated ? [] : [image],
      );
      const numbers = found.map(({ image }) => image);
      expect(
        numbers.toSorted((a, b) => a - b),
        `seed ${String(seed)}`,
      ).toEqual(own.map(({ image }) => image));
      for (const { image, area } of found) {
        const asked = own[image]?.height ?? 0;
        if (Math.abs(area.height - asked) < TOLERANCE) continue;
        // Only for want of room under the names, which take a third at most.
        expect(area.height).toBeGreaterThan(
          Math.min(asked, (room.height * 2) / 3 - 2 * PADDING.y) - TOLERANCE,
        );
        smaller += 1;
      }
    }
    expect(smaller).toBeGreaterThan(20);
  });

  test("stay inside the page and their cells", () => {
    for (const table of TABLES) {
      const { seed, drawn, tablePages, room, headingSpace } = table;
      const outside: unknown[] = [];
      for (const [index, { pieces }] of tablePages.entries()) {
        let bottom = 0;
        for (const { top, height } of pieces) {
          if (Math.abs(top - bottom) > TOLERANCE) outside.push({ index, top });
          bottom = top + height;
        }
        const own = room.height - (index === 0 ? headingSpace : 0);
        if (bottom > own + TOLERANCE) outside.push({ index, bottom });
      }
      for (const { piece, cell } of drawn) {
        const { x, width, style } = cell.box;
        const right = x + width + TOLERANCE;
        if (right > room.width + 2 * TOLERANCE) outside.push(cell.box);
        if (cell.image !== undefined) {
          const { area } = cell.image;
          const { top, height } = piece;
          const isInside =
            area.width > 0 &&
            area.x >= x - TOLERANCE &&
            area.x + area.width <= right &&
            area.top >= top - TOLERANCE &&
            area.top + area.height <= top + height + TOLERANCE;
          if (!isInside) outside.push(cell);
        }
        for (const line of cell.lines) {
          const end = line.x + line.text.length * style.fontSize;
          // One character may be wider than its cell.
          const sticksOut = line.x < x - TOLERANCE || end > right;
          if (sticksOut && line.text.length > 1) outside.push(line);
        }
      }
      expect(outside, `seed ${String(seed)}`).toEqual([]);
    }
  });

  test("have their names on each page, or once if they are high", () => {
    for (const { seed, rows, tablePages, room } of TABLES) {
      if (rows[0]?.kind !== "header") continue;
      const repeats = heightOf(tablePages, 0) <= room.height / 3;
      const pages = tablePages.filter(({ pieces }) => pieces.length > 0);
      const repeated = pages.filter(({ pieces }) => pieces[0]?.isRepeated);
      expect(repeated.length, `seed ${String(seed)}`).toBe(
        repeats ? pages.length - 1 : 0,
      );
    }
  });

  test("have no group's header at the foot of a page", () => {
    // Three lines of the largest text, and padding.
    const mostToStart = 3 * 18 * 1.25 + 2 * PADDING.y;
    for (const { seed, rows, tablePages, room } of TABLES) {
      const names = rows[0]?.kind === "header" ? heightOf(tablePages, 0) : 0;
      for (const { pieces } of tablePages) {
        const last = pieces.at(-1)?.row;
        const isGroup = (row: number) => rows[row]?.kind === "group";
        if (last === undefined || !isGroup(last)) continue;
        // Unless a page has no room for the headers and the start of the row
        // they stand above.
        let start = last;
        while (isGroup(start - 1)) start -= 1;
        let needed = 0;
        let row = start;
        for (; isGroup(row); row += 1) needed += heightOf(tablePages, row);
        const height = heightOf(tablePages, row);
        const hasImage = rows[row]?.cells.some(({ image }) => image);
        // An image is not cut, so a row starts with all of it.
        needed += hasImage === true ? height : Math.min(mostToStart, height);
        expect(
          needed,
          `seed ${String(seed)}, row ${String(last)}`,
        ).toBeGreaterThan(room.height - names);
      }
    }
  });
});

import { typeaheadIndex } from "../typeahead";
import { foldText } from "./match";

/**
 * Whether the keys reach disabled options: `"skip"` (the default, as a
 * native `<select>` does) or `"focus"`, which makes them reachable, to be
 * announced as unavailable and never chosen.
 */
export type DisabledOptions = "skip" | "focus";

/** What a listbox needs to know of a row to move over it. */
export interface NavigableRow {
  readonly kind: "header" | "option" | "action";
  readonly disabled: boolean;
}

/** A move of the active row. `rows` is how many rows a page holds. */
export type ActiveMove =
  | { readonly kind: "next" }
  | { readonly kind: "previous" }
  | { readonly kind: "first" }
  | { readonly kind: "last" }
  | { readonly kind: "pageDown"; readonly rows: number }
  | { readonly kind: "pageUp"; readonly rows: number };

/**
 * Whether the active row can land on `row`: never a header, a disabled
 * row only when `disabledOptions` is `"focus"`.
 */
export function isLandingRow(
  row: NavigableRow,
  disabledOptions: DisabledOptions,
): boolean {
  return (
    row.kind !== "header" && (!row.disabled || disabledOptions === "focus")
  );
}

/** The first landing row from `start` stepping by `step`, before `stop`; `null` for none. */
function findLanding(
  rows: readonly NavigableRow[],
  start: number,
  step: 1 | -1,
  stop: number,
  disabledOptions: DisabledOptions,
): number | null {
  for (let index = start; index !== stop; index += step) {
    const row = rows[index];
    if (row !== undefined && isLandingRow(row, disabledOptions)) {
      return index;
    }
  }
  return null;
}

/**
 * The row the active row moves to, or `null` when no row can be landed
 * on. Moves stop at the ends rather than wrapping, so a long list never
 * jumps end to end; a move with nowhere to go keeps `from`. With no active
 * row, "next" lands on the first row and "previous" on the last. A page
 * move lands on the row a page away, or the nearest landing row past it,
 * else the nearest before it.
 */
export function moveActive(
  rows: readonly NavigableRow[],
  from: number | null,
  move: ActiveMove,
  disabledOptions: DisabledOptions = "skip",
): number | null {
  const count = rows.length;
  const first = findLanding(rows, 0, 1, count, disabledOptions);
  if (first === null) {
    return null;
  }
  const last = findLanding(rows, count - 1, -1, -1, disabledOptions) ?? first;
  if (from === null || from < 0 || from >= count) {
    return move.kind === "previous" || move.kind === "last" ? last : first;
  }
  switch (move.kind) {
    case "first":
      return first;
    case "last":
      return last;
    case "next":
      return findLanding(rows, from + 1, 1, count, disabledOptions) ?? from;
    case "previous":
      return findLanding(rows, from - 1, -1, -1, disabledOptions) ?? from;
    case "pageDown": {
      const target = Math.min(from + Math.max(move.rows, 1), count - 1);
      return (
        findLanding(rows, target, 1, count, disabledOptions) ??
        findLanding(rows, target - 1, -1, from, disabledOptions) ??
        from
      );
    }
    case "pageUp": {
      const target = Math.max(from - Math.max(move.rows, 1), 0);
      return (
        findLanding(rows, target, -1, -1, disabledOptions) ??
        findLanding(rows, target + 1, 1, from, disabledOptions) ??
        from
      );
    }
  }
}

/** A row of a tree drawn as a flat list, as `flattenTree` gives it. */
export interface TreeNavigableRow extends NavigableRow {
  /** Depth from 1. */
  readonly level: number;
  /** The parent's row; `null` at the top. */
  readonly parent: number | null;
}

/** A move of the active row along a tree: up to the parent, or down into the children. */
export type TreeMove = "parent" | "firstChild";

/**
 * The row the active row moves to along the tree: to the nearest
 * ancestor it can land on (`"parent"`), or to the first child of `from`
 * it can land on (`"firstChild"`), which an open node's children follow
 * it to show. A move with nowhere to go keeps `from`.
 */
export function moveInTree(
  rows: readonly TreeNavigableRow[],
  from: number,
  move: TreeMove,
  disabledOptions: DisabledOptions = "skip",
): number {
  const row = rows[from];
  if (row === undefined) {
    return from;
  }
  if (move === "parent") {
    for (
      let ancestor = row.parent;
      ancestor !== null;
      ancestor = rows[ancestor]?.parent ?? null
    ) {
      const candidate = rows[ancestor];
      if (candidate !== undefined && isLandingRow(candidate, disabledOptions)) {
        return ancestor;
      }
    }
    return from;
  }
  for (let index = from + 1; index < rows.length; index++) {
    const below = rows[index];
    if (below === undefined || below.level <= row.level) {
      break;
    }
    if (below.parent === from && isLandingRow(below, disabledOptions)) {
      return index;
    }
  }
  return from;
}

/** A row type-ahead can find: `typeahead` is its label folded with `foldText`. */
export interface TypeaheadRow extends NavigableRow {
  readonly typeahead: string;
}

/**
 * The row the typed `buffer` finds, folded as labels are, among the rows
 * the active row can land on; `null` when none starts with it. Repeating
 * one letter steps through the rows it starts, from the one after `from`.
 */
export function typeaheadRow(
  rows: readonly TypeaheadRow[],
  from: number | null,
  buffer: string,
  locale: Intl.LocalesArgument,
  disabledOptions: DisabledOptions = "skip",
): number | null {
  const labels = rows.map((row) =>
    isLandingRow(row, disabledOptions) ? row.typeahead : "",
  );
  const index = typeaheadIndex(
    labels,
    from ?? -1,
    foldText(buffer, locale).text,
  );
  return index === -1 ? null : index;
}

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  bodyRowFrom,
  createRowVirtualizer,
  type KeptRow,
  type RowVirtualizer,
  type RowVirtualizerRange,
} from "@gridkitjs/dom";

export interface RowVirtualizerApi extends RowVirtualizerRange {
  /** Ref callback `GridBody` attaches to each rendered row's `<tr>`, keyed by that row's index in the full array. */
  measureRow: (index: number) => (element: HTMLTableRowElement | null) => void;
  /**
   * Scrolls so `index` is visible. Two-pass for a row not currently mounted:
   * jumps to an estimated offset immediately, then — once that row mounts and
   * its real height is measured — corrects the scroll position via the
   * mounted element's own `scrollIntoView`. A row already mounted is scrolled
   * to directly, in one pass. Works from a layout effect in the commit that
   * turns `enabled` on.
   */
  scrollToIndex: (index: number, options?: ScrollIntoViewOptions) => void;
}

interface UseRowVirtualizerOptions {
  /** Whether virtualization is active at all. `false` attaches nothing — no behavioral or performance difference from not virtualizing. */
  enabled: boolean;
  /** The full row array — only its `.length` and reference identity matter here; a new reference resets the measured heights (see below). */
  rows: readonly unknown[];
  /**
   * The `.gridkit-data-grid-tables` scroll area. The rows follow the header,
   * which sticks to its top, so the area's scroll position is the rows' own.
   */
  scrollRef: RefObject<HTMLDivElement | null>;
  /** The body's `<table>`, whose mounted rows a new virtualizer measures before its first window. */
  bodyTableRef: RefObject<HTMLTableElement | null>;
  estimatedRowHeight: number;
  overscan: number;
  /**
   * The index in `rows` of a row to keep drawn while it is outside the
   * window, such as the one being edited; `null` for none.
   */
  keptIndex: number | null;
}

/**
 * The rows the body draws: `allRows` while `enabled` is off, when the body
 * draws every row, and from the moment it turns on until the new virtualizer
 * reports; otherwise the `range` it reported last.
 */
type RowWindow =
  | { readonly kind: "allRows" }
  | { readonly kind: "range"; readonly range: RowVirtualizerRange };

const ALL_ROWS: RowWindow = { kind: "allRows" };

/** A grid mounted with `enabled` on draws no rows until its virtualizer reports, which it does before paint. */
const NO_ROWS: RowWindow = {
  kind: "range",
  range: {
    startIndex: 0,
    endIndex: -1,
    offsetBefore: 0,
    offsetAfter: 0,
    kept: null,
  },
};

function rangeOf(rowWindow: RowWindow, rowCount: number): RowVirtualizerRange {
  if (rowWindow.kind === "range") {
    return rowWindow.range;
  }
  return {
    startIndex: 0,
    endIndex: rowCount - 1,
    offsetBefore: 0,
    offsetAfter: 0,
    kept: null,
  };
}

/**
 * The row the body draws outside the window: `keptIndex`, or after the
 * render that lets it go, the row the virtualizer still reports, until it
 * reports the release. Releasing waits for the commit, where the
 * virtualizer reads the scroll position anew: an edit ending with focus in
 * it scrolls its row back into view as it ends, and the row then joins the
 * window rather than unmounting for a render, which would drop the focus.
 *
 * The virtualizer is told of a row it does not report yet while this render
 * runs, so the split it reports is normally the row's own. Until it reports
 * one (a row index past the count it was last given, while new rows have
 * not reached it yet), the row is drawn after the whole spacer on its side,
 * for a render that is redrawn before paint.
 */
function keptRowOf(
  range: RowVirtualizerRange,
  keptIndex: number | null,
  rowCount: number,
): KeptRow | null {
  const index = keptIndex ?? range.kept?.index ?? null;
  if (
    index === null ||
    index >= rowCount ||
    (index >= range.startIndex && index <= range.endIndex)
  ) {
    return null;
  }
  if (range.kept?.index === index) {
    return range.kept;
  }
  return {
    index,
    spaceBefore:
      index < range.startIndex ? range.offsetBefore : range.offsetAfter,
    spaceAfter: 0,
  };
}

/** The body rows mounted in `table`, each with its index among all the rows; spacer and sentinel rows carry none. */
function* mountedRows(
  table: HTMLTableElement | null,
): Generator<readonly [number, HTMLTableRowElement]> {
  for (const row of table?.tBodies[0]?.rows ?? []) {
    const target = bodyRowFrom(row);
    if (target !== null) {
      yield [target.rowIndex, row];
    }
  }
}

/** What a row is measured with before the first virtualizer is created. */
function ignoreRow(): () => void {
  return () => undefined;
}

/**
 * `@gridkitjs/dom`'s `createRowVirtualizer` on the scroll area, with the window of
 * rows it reports held as state for `GridBody` to render. The virtualizer is
 * state too, because `measureRow` is read while rendering: a new one —
 * `estimatedRowHeight` or `overscan` changed — re-renders every row with its
 * own ref callbacks, so the rows already mounted are measured anew. It is
 * also a ref, which `scrollToIndex` reads: in the commit that turns
 * `enabled` on, a parent's layout effect runs after the one here that
 * creates the virtualizer but before the render that puts it in state.
 *
 * Once `enabled` goes off, the destroyed virtualizer stays in state, where
 * it measures and scrolls nothing. The window goes back to every row, and
 * stays there when `enabled` comes back on until the new virtualizer
 * reports: the rows mounted then stay mounted, the focused one and the
 * browser's focus with it, and the body keeps its height, and so the scroll
 * area its position. An empty window, or the last one reported, would
 * unmount them for a pass, and could collapse the body and send the scroll
 * area to the top.
 * The new virtualizer measures every mounted row before it reports, so its
 * first window is the rows on screen: one placed by `estimatedRowHeight`
 * could miss them when real heights differ from it, unmounting the focused
 * row all the same.
 *
 * `keptIndex` is kept drawn outside the window through the virtualizer's
 * `keepRow`, and returned as `kept` with the spacers around it, for as long
 * as it is given.
 *
 * Layout effects, so the window settles before paint rather than showing the
 * previous one for a frame — the same reason `useElementWidth` measures in a
 * layout effect.
 *
 * The measured heights reset whenever `rows` becomes a new reference
 * (filter, sort, groupBy, or `dataSource` itself changing) rather than
 * tracking each of those individually — the simplest rule that stays
 * correct, at the cost of one remeasurement on those already-big operations.
 * Keying heights by row id instead, to survive a pure reorder, is a
 * considered, deliberately deferred enhancement.
 */
export default function useRowVirtualizer({
  enabled,
  rows,
  scrollRef,
  bodyTableRef,
  estimatedRowHeight,
  overscan,
  keptIndex,
}: UseRowVirtualizerOptions): RowVirtualizerApi {
  const [virtualizer, setVirtualizer] = useState<RowVirtualizer | null>(null);
  const instance = useRef<RowVirtualizer | null>(null);
  const rowCount = useRef(rows.length);
  const keptRow = useRef(keptIndex);
  const [rowWindow, setRowWindow] = useState(enabled ? NO_ROWS : ALL_ROWS);

  // While rendering, as state that follows a prop is adjusted: the render
  // that turns `enabled` back on must already draw every row.
  if (!enabled && rowWindow.kind !== "allRows") {
    setRowWindow(ALL_ROWS);
  }

  // While rendering too, for the same reason: the render that starts
  // keeping a row (an edit opened on one outside the window) draws it in
  // its place between the spacers, where whatever focuses it then scrolls
  // to, rather than somewhere it moves from a render later. The
  // virtualizer reports the window at once, which re-runs this render.
  // Letting a row go waits for the commit, below (see `keptRowOf`).
  if (keptIndex !== null) {
    virtualizer?.keepRow(keptIndex);
  }

  useLayoutEffect(() => {
    rowCount.current = rows.length;
    instance.current?.setRowCount(rows.length);
    instance.current?.resetHeights();
  }, [rows]);

  // After every commit, which also catches up a virtualizer that a render
  // React threw away told of a row.
  useLayoutEffect(() => {
    keptRow.current = keptIndex;
    instance.current?.keepRow(keptIndex);
  });

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!enabled || element === null) {
      return undefined;
    }
    const created = createRowVirtualizer(element, {
      estimatedRowHeight,
      overscan,
      onRange: (range) => {
        setRowWindow({ kind: "range", range });
      },
    });
    // Before its first window is drawn, which would otherwise be empty, and
    // placed from the rows on screen rather than from estimated heights.
    created.setRowCount(rowCount.current);
    created.measureRows(mountedRows(bodyTableRef.current));
    created.keepRow(keptRow.current);
    instance.current = created;
    setVirtualizer(created);
    return () => {
      created.destroy();
    };
  }, [enabled, scrollRef, bodyTableRef, estimatedRowHeight, overscan]);

  const range = rangeOf(rowWindow, rows.length);
  return {
    startIndex: range.startIndex,
    endIndex: range.endIndex,
    offsetBefore: range.offsetBefore,
    offsetAfter: range.offsetAfter,
    kept: keptRowOf(range, keptIndex, rows.length),
    measureRow: virtualizer?.measureRow ?? ignoreRow,
    scrollToIndex: (index, options) => {
      instance.current?.scrollToIndex(index, options);
    },
  };
}

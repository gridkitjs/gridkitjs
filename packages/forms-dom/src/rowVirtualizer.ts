import { visibleRange, type VisibleRange } from "@gridkitjs/forms-core";

/**
 * The row `keepRow` keeps drawn while it is outside the window, and how the
 * spacer on its side of the window splits around it: the renderer draws a
 * spacer of `spaceBefore`, the row, then a spacer of `spaceAfter` in place
 * of that side's one spacer, so the rows' total height stays the same.
 */
export interface KeptRow {
  /** The row's place among all the rows. */
  readonly index: number;
  /** The height of the rows between the window's edge and the row, on the side nearer the list's start. */
  readonly spaceBefore: number;
  /** The height of the rows between the row and the window's edge, on the side nearer the list's end. */
  readonly spaceAfter: number;
}

/** The window `onRange` reports: the rows to render, and the row kept drawn outside them. */
export interface RowVirtualizerRange extends VisibleRange {
  /** The row `keepRow` keeps while it is outside the window; `null` while none is kept or it is inside. */
  readonly kept: KeptRow | null;
}

export interface RowVirtualizerOptions {
  /** The height assumed for a row not yet measured. */
  readonly estimatedRowHeight: number;
  /** Rows rendered beyond each edge of the visible area. */
  readonly overscan: number;
  /**
   * The window of rows to render moved: called whenever a scroll, a resize
   * of the scroll element, a measured row height, a change of rows or of
   * the row kept moves it, and never with a window equal to the last.
   */
  readonly onRange: (range: RowVirtualizerRange) => void;
}

export interface RowVirtualizer {
  /** How many rows there are. Measured heights of the rows that remain are kept. */
  readonly setRowCount: (count: number) => void;
  /**
   * Forgets every measured height, for rows that are no longer the ones
   * measured. A `scrollToIndex` still waiting for its row is dropped too:
   * the row it asked for is no longer at that index.
   */
  readonly resetHeights: () => void;
  /**
   * A ref callback for the element of row `index` (its place among all the
   * rows, not among those rendered): measured while mounted, forgotten once
   * called with `null`. The same function for the same index every time, so
   * a renderer re-attaching it on every render costs nothing.
   */
  readonly measureRow: (index: number) => (element: HTMLElement | null) => void;
  /**
   * Reads the heights of rows already laid out, each paired with its index
   * among all the rows, and works out the window once for all of them: for
   * rows drawn before this virtualizer existed, so its first window is the
   * one on screen rather than one placed by `estimatedRowHeight`. Indices
   * past the row count are skipped. It does not observe the rows;
   * `measureRow` does that once the renderer hands them over.
   */
  readonly measureRows: (
    rows: Iterable<readonly [index: number, element: Element]>,
  ) => void;
  /**
   * Scrolls so row `index` is in view. A mounted row is scrolled to directly;
   * one outside the window is jumped to at its estimated offset, then
   * scrolled to properly once it mounts and can be measured. A later call
   * replaces one still waiting for its row; a row count that no longer holds
   * that row, or `resetHeights`, drops it.
   */
  readonly scrollToIndex: (
    index: number,
    options?: ScrollIntoViewOptions,
  ) => void;
  /**
   * Keeps row `index` drawn while it is outside the window, reported as the
   * window's `kept` row, until called with `null` or `destroy`: for a row
   * whose element must outlive scrolling away, such as one holding an
   * input the user is typing in. One row at a time; a later call replaces
   * it. Kept through `setRowCount` and `resetHeights`, it is reported
   * again once the rows hold its index. The window is worked out from the
   * scroll position as it is at the call, so a row scrolled into view just
   * before it is released joins the window rather than being dropped.
   */
  readonly keepRow: (index: number | null) => void;
  /**
   * Stops listening, measuring and scrolling, for good: every method does
   * nothing after it.
   */
  readonly destroy: () => void;
}

/**
 * Where the virtualizer is in its life: `ready`, `awaiting-row` while a
 * `scrollToIndex` waits for its row to mount to scroll to it properly, and
 * `destroyed` for good.
 */
type VirtualizerPhase =
  | { readonly kind: "ready" }
  | {
      readonly kind: "awaiting-row";
      readonly index: number;
      readonly options: ScrollIntoViewOptions | undefined;
    }
  | { readonly kind: "destroyed" };

const READY: VirtualizerPhase = { kind: "ready" };

function sameKeptRow(a: KeptRow | null, b: KeptRow | null): boolean {
  return a === null || b === null
    ? a === b
    : a.index === b.index &&
        a.spaceBefore === b.spaceBefore &&
        a.spaceAfter === b.spaceAfter;
}

function sameRange(a: RowVirtualizerRange, b: RowVirtualizerRange): boolean {
  return (
    a.startIndex === b.startIndex &&
    a.endIndex === b.endIndex &&
    a.offsetBefore === b.offsetBefore &&
    a.offsetAfter === b.offsetAfter &&
    sameKeptRow(a.kept, b.kept)
  );
}

/**
 * Windows a long list of rows inside `scrollElement` down to those near its
 * scroll position, measuring each rendered row's real height rather than
 * assuming a uniform one — rows are not uniform (`.is-wrapped` cells, group
 * header and summary rows), so a fixed-height virtualizer would either break
 * wrapping or rule it out. The renderer draws `onRange`'s window, with
 * spacers of `offsetBefore`/`offsetAfter` around it, and the `kept` row
 * between two spacers in place of one of them, and hands each row's
 * element to `measureRow`.
 *
 * The heights are a mutable array, not a structure rebuilt per measurement:
 * one can arrive many times a second while scrolling. The pure arithmetic
 * over them is `@gridkitjs/core`'s `visibleRange`; this owns only the
 * mutability around it and the listeners that feed it — the scroll position,
 * the scroll element's height, and one `ResizeObserver` shared by every
 * mounted row.
 */
export function createRowVirtualizer(
  scrollElement: HTMLElement,
  options: RowVirtualizerOptions,
): RowVirtualizer {
  const { estimatedRowHeight, overscan, onRange } = options;

  let heights: (number | undefined)[] = [];
  let scrollTop = scrollElement.scrollTop;
  let viewportHeight = scrollElement.clientHeight;
  let range: RowVirtualizerRange | null = null;
  let phase: VirtualizerPhase = READY;
  /** The row `keepRow` asked for, whether or not the rows hold it now. */
  let keptIndex: number | null = null;

  const elements = new Map<number, HTMLElement>();
  const indexByElement = new Map<Element, number>();
  const refCallbacks = new Map<number, (element: HTMLElement | null) => void>();

  /** The height of rows `from` up to, but not including, `to`. */
  function heightBetween(from: number, to: number): number {
    let total = 0;
    for (let index = from; index < to; index++) {
      total += heights[index] ?? estimatedRowHeight;
    }
    return total;
  }

  /** The kept row, when the rows hold it and `visible` leaves it out. */
  function keptRowOutside(visible: VisibleRange): KeptRow | null {
    if (keptIndex === null || keptIndex >= heights.length) {
      return null;
    }
    if (keptIndex < visible.startIndex) {
      return {
        index: keptIndex,
        spaceBefore: heightBetween(0, keptIndex),
        spaceAfter: heightBetween(keptIndex + 1, visible.startIndex),
      };
    }
    if (keptIndex > visible.endIndex) {
      return {
        index: keptIndex,
        spaceBefore: heightBetween(visible.endIndex + 1, keptIndex),
        spaceAfter: heightBetween(keptIndex + 1, heights.length),
      };
    }
    return null;
  }

  function recompute(): void {
    if (phase.kind === "destroyed") {
      return;
    }
    const visible = visibleRange(
      heights,
      estimatedRowHeight,
      scrollTop,
      viewportHeight,
      overscan,
    );
    const next = { ...visible, kept: keptRowOutside(visible) };
    if (range !== null && sameRange(range, next)) {
      return;
    }
    range = next;
    onRange(next);
  }

  /**
   * Reads the kept row's height again when it is mounted and its height is
   * not known: the spacers beside it add up to the side's height only with
   * its real one, and its observer reports a change of size, not a height
   * `resetHeights` forgot.
   */
  function measureKeptRow(): void {
    const element = keptIndex === null ? undefined : elements.get(keptIndex);
    if (
      keptIndex !== null &&
      element !== undefined &&
      heights[keptIndex] === undefined
    ) {
      heights[keptIndex] = element.getBoundingClientRect().height;
    }
  }

  const rowObserver = new ResizeObserver((entries) => {
    let changed = false;
    for (const entry of entries) {
      const index = indexByElement.get(entry.target);
      if (index === undefined) continue;
      const height = entry.target.getBoundingClientRect().height;
      if (heights[index] !== height) {
        heights[index] = height;
        changed = true;
      }
    }
    if (changed) {
      recompute();
    }
  });

  // Kept current here rather than read on each recompute: a scroll can fire
  // many times a second, and each one only needs to feed the next window.
  const viewportObserver = new ResizeObserver(() => {
    viewportHeight = scrollElement.clientHeight;
    recompute();
  });
  viewportObserver.observe(scrollElement);

  function handleScroll(): void {
    scrollTop = scrollElement.scrollTop;
    recompute();
  }
  scrollElement.addEventListener("scroll", handleScroll, { passive: true });

  recompute();

  return {
    setRowCount(count) {
      if (phase.kind === "awaiting-row" && phase.index >= count) {
        phase = READY;
      }
      heights = Array.from({ length: count }, (_, index) => heights[index]);
      recompute();
    },
    resetHeights() {
      if (phase.kind === "awaiting-row") {
        phase = READY;
      }
      heights = new Array<number | undefined>(heights.length).fill(undefined);
      measureKeptRow();
      recompute();
    },
    measureRow(index) {
      let callback = refCallbacks.get(index);
      if (callback === undefined) {
        callback = (element) => {
          const previous = elements.get(index);
          if (previous !== undefined) {
            rowObserver.unobserve(previous);
            indexByElement.delete(previous);
            elements.delete(index);
          }
          if (element === null || phase.kind === "destroyed") {
            return;
          }
          elements.set(index, element);
          indexByElement.set(element, index);
          rowObserver.observe(element);
          if (phase.kind === "awaiting-row" && phase.index === index) {
            element.scrollIntoView(phase.options);
            phase = READY;
          }
        };
        refCallbacks.set(index, callback);
      }
      return callback;
    },
    measureRows(rows) {
      if (phase.kind === "destroyed") {
        return;
      }
      for (const [index, element] of rows) {
        if (index >= 0 && index < heights.length) {
          heights[index] = element.getBoundingClientRect().height;
        }
      }
      recompute();
    },
    scrollToIndex(index, scrollOptions) {
      if (phase.kind === "destroyed" || heights.length === 0) {
        return;
      }
      const clamped = Math.max(0, Math.min(index, heights.length - 1));
      const mounted = elements.get(clamped);
      if (mounted !== undefined) {
        phase = READY;
        mounted.scrollIntoView(scrollOptions);
        return;
      }
      phase = { kind: "awaiting-row", index: clamped, options: scrollOptions };
      scrollElement.scrollTop = heightBetween(0, clamped);
    },
    keepRow(index) {
      if (phase.kind === "destroyed" || index === keptIndex) {
        return;
      }
      keptIndex = index;
      // Read now rather than at the next `scroll` event, which the browser
      // sends a frame after a scroll made by script.
      scrollTop = scrollElement.scrollTop;
      measureKeptRow();
      recompute();
    },
    destroy() {
      phase = { kind: "destroyed" };
      keptIndex = null;
      scrollElement.removeEventListener("scroll", handleScroll);
      viewportObserver.disconnect();
      rowObserver.disconnect();
      elements.clear();
      indexByElement.clear();
    },
  };
}

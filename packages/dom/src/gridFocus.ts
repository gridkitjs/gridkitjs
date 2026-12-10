import { headerFocus, type GridFocus } from "@gridkitjs/core";
import {
  clampFocus,
  nextFocusForKey,
  type NavigationModifiers,
  type WritingDirection,
} from "@gridkitjs/core/renderer";
import { keyOrigin } from "./keyOrigin";

/** Rows a page key moves when the viewport cannot be measured. */
const FALLBACK_PAGE = 10;

/**
 * The window of rows a row virtualizer has drawn, and a way to bring a row
 * into it — what a focus move needs when its target row may not be mounted.
 */
export interface FocusVirtualRange {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly scrollToIndex: (index: number) => void;
}

/** How to find the rendered rows the browser's focus moves among. */
export interface GridFocusRows {
  /** The header row's element, `null` while none is rendered. */
  readonly getHeaderRow: () => HTMLTableRowElement | null;
  /** Body row `rowIndex`'s element — `findBodyRow` finds it — `null` while it is not rendered. */
  readonly getBodyRow: (rowIndex: number) => HTMLTableRowElement | null;
}

export interface GridFocusOptions {
  /** Body rows, counting group headers and summaries — every row a key could step through. */
  readonly rowCount: number;
  readonly columnCount: number;
  /**
   * Rows the vertical keys step over rather than stop on — a group's own
   * summary row, which takes a row slot but is not a stop of its own.
   */
  readonly isSkippableRow?: ((rowIndex: number) => boolean) | undefined;
  /**
   * The window the renderer drew, when rows are virtualized. A move can
   * target a row outside it — `ArrowDown` past its end, or `Ctrl+End` — that
   * no lookup would find until it is scrolled into range.
   */
  readonly virtualRange?: FocusVirtualRange | null | undefined;
  /**
   * Whether focus on `element`, inside the cell a move lands on, stays
   * there, as focus on a control `keyOrigin` sorts as text entry or a
   * control does: markup the renderer draws that holds focus whatever it is,
   * such as a cell editor, whose template may focus a plain element with a
   * `tabindex`.
   */
  readonly keepsFocus?: ((element: Element) => boolean) | undefined;
}

export interface GridFocusController {
  /**
   * The cell holding the grid's single tab stop, clamped into the current
   * row and column counts. The same object until it changes, so it can serve
   * as a renderer's snapshot.
   */
  readonly getFocus: () => GridFocus;
  /** Calls `listener` whenever the focused cell moves. Returns the unsubscribe. */
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Replaces the options, as a renderer does on every render with its
   * current counts and window. Calls no listener: the renderer calling it is
   * already drawing.
   */
  readonly setOptions: (options: GridFocusOptions) => void;
  /**
   * Moves the tab stop, and the browser's focus with it once the renderer
   * has drawn the move (see `focusDrawnCell`). Moving to the cell already
   * focused does nothing, which is what lets a cell's own `focus` event
   * report a click through here without a loop.
   */
  readonly focusCell: (focus: GridFocus) => void;
  /**
   * Moves the tab stop as `key` does — the arrows, Home, End, the page keys,
   * with Ctrl for the grid's corners. Returns whether the key was one of
   * them, in which case the caller prevents its default: taken even when the
   * move lands nowhere, or an arrow at the last row would scroll the page
   * out from under the grid.
   *
   * `direction` is the way the grid's rows run, which the left and right
   * arrows follow — `writingDirection` of the element the key was pressed
   * in. Defaults to `"ltr"`.
   */
  readonly handleKey: (
    key: string,
    modifiers: NavigationModifiers,
    pageSize: number,
    direction?: WritingDirection,
  ) => boolean;
  /**
   * Connects the tab stop to the rendered rows, which the browser's focus
   * then follows it among. Returns the function that disconnects them.
   *
   * `root`, the element holding every row, lets the user take over from a
   * move still waiting for its row to be drawn: focus leaving `root`, or a
   * wheel or a press inside it, drops the move, so a row mounting later
   * neither scrolls back to itself nor pulls focus back into the grid.
   */
  readonly attach: (
    rows: GridFocusRows,
    root?: HTMLElement | null,
  ) => () => void;
  /**
   * Called by the renderer once it has drawn `drawn` — a value `getFocus`
   * returned — so the browser's focus follows a move to the cell now in the
   * markup. Does nothing unless a move to exactly that drawing is pending,
   * and leaves focus where it is when it is already on a control inside
   * that cell (see `keyOrigin`), as when Tab or a click lands on one, or on
   * an element inside it that `keepsFocus` accepts.
   */
  readonly focusDrawnCell: (drawn: GridFocus) => void;
}

/**
 * The cell at a coordinate. `columnIndex` is clamped to the row's own last
 * cell rather than read directly: a group-header row renders one
 * `<td colSpan>` regardless of the column count, so a focus arriving from a
 * data row further right would otherwise address a cell that row doesn't
 * have.
 */
function cellIn(
  row: HTMLTableRowElement | null,
  columnIndex: number,
): HTMLElement | null {
  if (row === null) {
    return null;
  }
  return row.cells[Math.min(columnIndex, row.cells.length - 1)] ?? null;
}

/** Whether `a` and `b` are the same cell. */
function sameCell(a: GridFocus, b: GridFocus): boolean {
  if (a.area === "body" && b.area === "body") {
    return a.rowIndex === b.rowIndex && a.columnIndex === b.columnIndex;
  }
  return a.area === b.area && a.columnIndex === b.columnIndex;
}

/**
 * Body row `rowIndex` in `bodyTable`, by its `data-gridkit-row-index` rather
 * than by its position in `tBodies[0].rows`: a virtualized body holds only a
 * slice of the rows, behind a leading spacer `<tr>`, so once the window
 * scrolls a DOM position no longer matches the row's index in the full array
 * and addresses some other mounted row, or none.
 *
 * The attribute holds a plain integer, so the selector needs no escaping,
 * unlike one built from a consumer's row id.
 */
export function findBodyRow(
  bodyTable: HTMLTableElement | null,
  rowIndex: number,
): HTMLTableRowElement | null {
  return (
    bodyTable?.tBodies[0]?.querySelector<HTMLTableRowElement>(
      `:scope > tr[data-gridkit-row-index="${String(rowIndex)}"]`,
    ) ?? null
  );
}

/** A computed length in pixels, or 0 for anything else. */
function pixelsOf(value: string): number {
  const pixels = Number.parseFloat(value);
  return Number.isNaN(pixels) ? 0 : pixels;
}

/**
 * How many rows fit the area the rows scroll in, which is what a page key
 * moves: `scrollElement`, or else `bodyTable`'s parent, less the block
 * `scroll-margin` of the rows (what a header or footer sticking to its edges
 * covers). Reads the first rendered row's height, and falls back to ten
 * rows when nothing can be measured.
 */
export function measurePageSize(
  bodyTable: HTMLTableElement | null,
  scrollElement?: HTMLElement | null,
): number {
  const firstRow = bodyTable?.tBodies[0]?.rows[0];
  const viewport = scrollElement ?? bodyTable?.parentElement;
  if (
    firstRow === undefined ||
    viewport === null ||
    viewport === undefined ||
    firstRow.offsetHeight === 0
  ) {
    return FALLBACK_PAGE;
  }
  const style = getComputedStyle(firstRow);
  const height =
    viewport.clientHeight -
    pixelsOf(style.scrollMarginTop) -
    pixelsOf(style.scrollMarginBottom);
  return Math.max(1, Math.floor(height / firstRow.offsetHeight));
}

/**
 * The grid's single tab stop and the keys that move it, which is what
 * `role="grid"` obliges: arrow keys travel cell to cell and Tab passes the
 * whole grid by. The renderer attaches its rows, draws `getFocus()` —
 * `tabindex="0"` on that cell, `-1` on every other — re-reads it when
 * `subscribe` calls, and calls `focusDrawnCell` after drawing.
 *
 * Separate from selection, because focus and selection are different states:
 * a cell is focused while travelling before anything is selected, and every
 * cell of a range is selected without being focused. Navigation also has to
 * work with selection off entirely.
 *
 * Starts on the header row's first cell.
 */
export function createGridFocus(
  initialOptions: GridFocusOptions,
): GridFocusController {
  let options = initialOptions;
  let rows: GridFocusRows | null = null;
  const listeners = new Set<() => void>();

  /**
   * Clamped on the way out rather than written back, so a coordinate pushed
   * out of range by a change to the data is restored when the data comes
   * back.
   */
  let stored: GridFocus = headerFocus(0);
  let snapshot = {
    stored,
    rowCount: options.rowCount,
    columnCount: options.columnCount,
    focus: clampFocus(stored, options.rowCount, options.columnCount),
  };

  /**
   * The move the browser's focus still has to follow, or `null` once it has,
   * or once the user took over from it (see `attach`). Without it every drawing would pull focus into the grid, the first
   * included.
   *
   * Holds the very `stored` object `focusCell` wrote rather than a flag, so
   * only a drawing made from that move can act on it. Under virtualization a
   * scroll can commit a drawing just before a key press, and a renderer may
   * run that older drawing's after-draw step only once the press has marked
   * a new move pending. With a flag, that stale step found its own (still
   * mounted) cell, focused it and cleared the flag, so the new move's own
   * step returned early and never scrolled its row into range.
   */
  let pendingMove: GridFocus | null = null;

  function getFocus(): GridFocus {
    if (
      snapshot.stored !== stored ||
      snapshot.rowCount !== options.rowCount ||
      snapshot.columnCount !== options.columnCount
    ) {
      snapshot = {
        stored,
        rowCount: options.rowCount,
        columnCount: options.columnCount,
        focus: clampFocus(stored, options.rowCount, options.columnCount),
      };
    }
    return snapshot.focus;
  }

  function dropPendingMove(): void {
    pendingMove = null;
  }

  function listenForTakeover(root: HTMLElement): () => void {
    // Focus moving between cells stays in `root`, and focus lost to a cell
    // unmounting goes nowhere: only focus going somewhere else leaves it.
    function onFocusOut(event: FocusEvent): void {
      const to = event.relatedTarget;
      if (to instanceof Node && !root.contains(to)) {
        dropPendingMove();
      }
    }
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("wheel", dropPendingMove, { passive: true });
    root.addEventListener("pointerdown", dropPendingMove);
    return () => {
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("wheel", dropPendingMove);
      root.removeEventListener("pointerdown", dropPendingMove);
    };
  }

  function focusCell(focus: GridFocus): void {
    const next = clampFocus(focus, options.rowCount, options.columnCount);
    if (sameCell(next, getFocus())) {
      return;
    }
    pendingMove = next;
    stored = next;
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    getFocus,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setOptions(next) {
      options = next;
    },
    focusCell,
    handleKey(key, modifiers, pageSize, direction) {
      const next = nextFocusForKey(
        key,
        modifiers,
        getFocus(),
        options.rowCount,
        options.columnCount,
        pageSize,
        options.isSkippableRow,
        direction,
      );
      if (next === null) {
        return false;
      }
      focusCell(next);
      return true;
    },
    attach(next, root) {
      rows = next;
      const stopListening = root == null ? undefined : listenForTakeover(root);
      return () => {
        stopListening?.();
        if (rows === next) {
          rows = null;
        }
      };
    },
    focusDrawnCell(drawn) {
      if (
        rows === null ||
        pendingMove === null ||
        snapshot.stored !== pendingMove ||
        snapshot.focus !== drawn
      ) {
        return;
      }
      const cell = cellIn(
        drawn.area === "header"
          ? rows.getHeaderRow()
          : rows.getBodyRow(drawn.rowIndex),
        drawn.columnIndex,
      );
      if (cell !== null) {
        pendingMove = null;
        // Focusing the cell the browser already sits on is a no-op, which is
        // what makes one method serve both a key press and a cell reporting
        // a click.
        const active = cell.ownerDocument.activeElement;
        if (
          active !== null &&
          active !== cell &&
          cell.contains(active) &&
          (keyOrigin(active) !== "grid" ||
            options.keepsFocus?.(active) === true)
        ) {
          return;
        }
        const moving = active !== cell;
        cell.focus();
        if (moving) {
          // A browser leaves a cell that focus finds partly in view where it
          // is, which can be under a header or footer stuck over the rows or
          // a pinned column stuck over the others (Firefox for body cells,
          // Chromium and WebKit for header cells). "nearest", with the
          // scroll margin a renderer gives its cells for them, brings it
          // wholly into view, and is a no-op for a cell focus already did.
          cell.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        return;
      }

      // The target row isn't mounted — under virtualization, that means it's
      // outside the drawn window rather than an actual failure. Ask for it to
      // be brought into range; the move stays pending, so the next drawing
      // retries once the row mounts. Without virtualization (or for a row
      // out of bounds even for it) there is nothing further to try, so the
      // move is dropped rather than left to retry forever. The header is
      // never virtualized.
      const range = options.virtualRange;
      if (
        range != null &&
        drawn.area === "body" &&
        (drawn.rowIndex < range.startIndex || drawn.rowIndex > range.endIndex)
      ) {
        range.scrollToIndex(drawn.rowIndex);
        return;
      }
      pendingMove = null;
    },
  };
}

import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import type { GridFocus } from "@gridkitjs/core";
import {
  createGridFocus,
  findBodyRow,
  measurePageSize,
  writingDirection,
  type FocusVirtualRange,
  type GridFocusOptions,
  type GridFocusRows,
} from "@gridkitjs/dom";
import { isInCellEditor } from "./cellEditor/editorTargets";

interface UseGridNavigationOptions {
  /**
   * The `role="grid"` element holding every row: focus leaving it, or a
   * wheel or press inside it, drops a move still waiting for its row.
   */
  gridRef: RefObject<HTMLElement | null>;
  headerTableRef: RefObject<HTMLTableElement | null>;
  bodyTableRef: RefObject<HTMLTableElement | null>;
  rowCount: number;
  columnCount: number;
  /**
   * Rows the vertical navigation keys step over rather than land a tab stop
   * on — a group's own summary row (`groupAggregateDisplay: "row"`), which
   * still occupies a real row slot for `rowCount` purposes but is
   * presentational, not a stop of its own. Left unset (skips nothing) for a
   * grid with no such rows.
   */
  isSkippableRow?: ((rowIndex: number) => boolean) | undefined;
  /**
   * The window `useRowVirtualizer` drew, present only when `virtualized` is
   * on, in which case behavior is otherwise unchanged. A focus move can
   * target a row index that isn't currently mounted — `ArrowDown` repeated
   * past the mounted window's end, or `End`/`Ctrl+End` jumping straight to
   * the last row.
   */
  virtualRange?: FocusVirtualRange | null | undefined;
}

export interface GridNavigationApi {
  focus: GridFocus;
  /**
   * `0` for the focused cell and `-1` for every other. A grid is one tab stop:
   * tabbing reaches it, and the arrow keys move within it.
   */
  tabIndexFor: (cell: GridFocus) => 0 | -1;
  /** Moves the tab stop, and the browser's focus with it. */
  focusCell: (focus: GridFocus) => void;
  /**
   * `focusCell` for a cell on screen, whose browser focus moves now rather
   * than once the move is drawn — for something about to take focus from
   * it, such as a menu opened on it, which the drawing would pull focus back
   * out of. It renders nothing synchronously, so it is safe in an effect.
   */
  focusCellNow: (focus: GridFocus) => void;
  /**
   * The cell holding the tab stop, as drawn now, or `null` while its row is
   * not drawn — where focus goes when the element it was to go back to has
   * gone, as a header does when a menu opened on it hides its column.
   */
  tabStopCell: () => HTMLElement | null;
  /** Handles the navigation keys, leaving every other key to bubble. */
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}

/**
 * `0` for the column holding the tab stop and `-1` for every other.
 * Standalone rather than reached only through the hook's own `tabIndexFor`,
 * because `GridRow` is `memo()`-wrapped and cannot take the whole `nav`
 * object as a prop without defeating that boundary. Takes the row's own
 * already-narrowed `focusedColumnIndex` (`null` when focus sits on a
 * different row) rather than a `GridFocus`, since that narrowing —
 * `focusedColumnInRow`, done once per row in `GridBody` — is what keeps a
 * focus move from re-rendering every row instead of the two it actually
 * touches.
 */
export function tabIndexFor(
  columnIndex: number,
  focusedColumnIndex: number | null,
): 0 | -1 {
  return columnIndex === focusedColumnIndex ? 0 : -1;
}

/**
 * The column holding the tab stop when it sits in body row `rowIndex`, or
 * `null` when it sits in another row or in the header.
 */
export function focusedColumnInRow(
  focus: GridFocus,
  rowIndex: number,
): number | null {
  return focus.area === "body" && focus.rowIndex === rowIndex
    ? focus.columnIndex
    : null;
}

function sameCell(a: GridFocus, b: GridFocus): boolean {
  if (a.columnIndex !== b.columnIndex) {
    return false;
  }
  return a.area === "header"
    ? b.area === "header"
    : focusedColumnInRow(b, a.rowIndex) !== null;
}

/**
 * The grid's single tab stop, kept by `@gridkitjs/dom`'s `createGridFocus`
 * and drawn from it: created once, handed the current counts and window on
 * every render, and subscribed to, so a move re-renders the grid. The
 * header row comes from the header table's own `.tHead`; a body row through
 * `findBodyRow`, by its `data-gridkit-row-index`.
 */
export default function useGridNavigation({
  gridRef,
  headerTableRef,
  bodyTableRef,
  rowCount,
  columnCount,
  isSkippableRow,
  virtualRange,
}: UseGridNavigationOptions): GridNavigationApi {
  const options: GridFocusOptions = {
    rowCount,
    columnCount,
    isSkippableRow,
    virtualRange,
    // A template's editor may focus any element of its own.
    keepsFocus: isInCellEditor,
  };
  const [gridFocus] = useState(() => createGridFocus(options));
  // During render, like `useGridController`'s `setOptions`: the focus this
  // render draws is clamped to this render's row and column counts.
  gridFocus.setOptions(options);
  // `getFocus` serves the server too: nothing can move focus before the grid
  // hydrates, so both sides draw the same initial tab stop.
  const focus = useSyncExternalStore(
    gridFocus.subscribe,
    gridFocus.getFocus,
    gridFocus.getFocus,
  );

  const [rows] = useState<GridFocusRows>(() => ({
    getHeaderRow: () => headerTableRef.current?.tHead?.rows[0] ?? null,
    getBodyRow: (rowIndex) => findBodyRow(bodyTableRef.current, rowIndex),
  }));
  useLayoutEffect(
    () => gridFocus.attach(rows, gridRef.current),
    [gridFocus, rows, gridRef],
  );

  // After every commit rather than only when `focus` changes: under
  // virtualization the target row may mount only in a later drawing, once
  // the window has scrolled to it, and this is what retries.
  useEffect(() => {
    gridFocus.focusDrawnCell(focus);
  });

  // A new object each render, as the other hooks here return: `tabIndexFor`
  // closes over the focus it draws.
  return {
    focus,
    tabIndexFor: (cell) => (sameCell(cell, focus) ? 0 : -1),
    focusCell: gridFocus.focusCell,
    focusCellNow: (next) => {
      gridFocus.focusCell(next);
      // The cell is drawn already, all but its tab stop, so the move is
      // followed now, and the drawing that redraws the stop has none left.
      gridFocus.focusDrawnCell(gridFocus.getFocus());
    },
    tabStopCell: () => {
      // Read from the store rather than this render's `focus`: an overlay
      // asks while the drawing that moved the stop is being committed.
      const stop = gridFocus.getFocus();
      const cells = (
        stop.area === "header"
          ? rows.getHeaderRow()
          : rows.getBodyRow(stop.rowIndex)
      )?.cells;
      // A group header's row has one cell, whatever column the stop is in.
      return cells?.[Math.min(stop.columnIndex, cells.length - 1)] ?? null;
    },
    onKeyDown: (event) => {
      if (
        gridFocus.handleKey(
          event.key,
          event,
          measurePageSize(bodyTableRef.current, gridRef.current),
          writingDirection(event.currentTarget),
        )
      ) {
        event.preventDefault();
      }
    },
  };
}

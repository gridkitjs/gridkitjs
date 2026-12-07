import type { FormsMessages } from "@gridkitjs/forms-core";
import type { DataGridApi } from "@gridkitjs/react";
import {
  useLayoutEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";

/**
 * The rows' height that leaves the grid's scroll area as tall as its box:
 * `height` bounds the rows alone, and the area adds the header and footer
 * to it. The forms stylesheet sizes that box to the space the dialog or
 * the dropdown leaves.
 */
export const FILL_HEIGHT =
  "calc(100% - var(--gridkit-header-height, 0px) - var(--gridkit-footer-height, 0px))";

/** Whether `event` is on a cell of `grid` itself, not on a control a template drew in it. */
function onGridCell<R>(event: KeyboardEvent, grid: DataGridApi<R>): boolean {
  const { target } = event;
  return (
    target instanceof Element &&
    (target.getAttribute("role") === "gridcell" ||
      target.getAttribute("role") === "columnheader") &&
    grid.table?.contains(target) === true
  );
}

/**
 * What Enter on a body cell of `grid` means: `"row"` for a plain Enter,
 * `"choose"` for Ctrl+Enter (Cmd+Enter on a Mac), the dialog's own key to
 * choose; `null` otherwise.
 */
export function cellEnter<R>(
  event: KeyboardEvent,
  grid: DataGridApi<R>,
): "row" | "choose" | null {
  if (
    event.key !== "Enter" ||
    event.altKey ||
    event.shiftKey ||
    event.isComposing ||
    !onGridCell(event, grid) ||
    grid.getFocusedCell().area !== "body"
  ) {
    return null;
  }
  return event.ctrlKey || event.metaKey ? "choose" : "row";
}

/** Whether `event` is ↑ on the first body row of `grid`, or on its header. */
export function upFromTop<R>(
  event: KeyboardEvent,
  grid: DataGridApi<R>,
): boolean {
  if (
    event.key !== "ArrowUp" ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !onGridCell(event, grid)
  ) {
    return false;
  }
  const focused = grid.getFocusedCell();
  return focused.area === "header" || focused.rowIndex === 0;
}

/** The row of `grid` that holds its focused cell, when that is a data row. */
export function focusedRow<R>(grid: DataGridApi<R>): R | null {
  const focused = grid.getFocusedCell();
  if (focused.area !== "body") {
    return null;
  }
  const row = grid.getPageRows()[focused.rowIndex];
  return row?.kind === "data" ? row.row : null;
}

/** Focuses the first cell of `grid`'s first row, or of its header when it has none. */
export function focusFirstRow<R>(grid: DataGridApi<R> | null): void {
  grid?.focusCell(
    grid.getPageRows().length > 0
      ? { area: "body", rowIndex: 0, columnIndex: 0 }
      : { area: "header", columnIndex: 0 },
  );
}

/**
 * Hears `keydown` on the grid's own element, in a layout effect that
 * removes the listener. The grid has no row-activation event, and its keys
 * reach React only after they bubble out of its element, so a listener
 * there reads the focused cell and can stop a key before the grid acts
 * on it. `onKeyDown` may change on every render.
 */
export function useGridKeyDown<R>(
  api: RefObject<DataGridApi<R> | null>,
  onKeyDown: (event: KeyboardEvent, grid: DataGridApi<R>) => void,
): void {
  const latest = useRef(onKeyDown);
  useLayoutEffect(() => {
    latest.current = onKeyDown;
  });
  useLayoutEffect(() => {
    const element = api.current?.element;
    if (element === null || element === undefined) {
      return undefined;
    }
    const listener = (event: KeyboardEvent): void => {
      // The grid hands a new API each render: read the latest one.
      const grid = api.current;
      if (grid !== null) {
        latest.current(event, grid);
      }
    };
    element.addEventListener("keydown", listener);
    return () => {
      element.removeEventListener("keydown", listener);
    };
  }, [api]);
}

/**
 * A failed load in place of the rows, with a button that asks again.
 * WebKit focuses no button it clicks, so the button takes focus itself.
 */
export function LoadFailed({
  strings,
  onRetry,
}: {
  readonly strings: FormsMessages;
  readonly onRetry: () => void;
}) {
  return (
    <span className="gridkit-forms-lookup-grid-failed">
      {strings.optionsFailed}{" "}
      <button
        type="button"
        className="gridkit-forms-lookup-grid-retry"
        onMouseDown={(event: ReactMouseEvent<HTMLButtonElement>) => {
          event.preventDefault();
          event.currentTarget.focus();
        }}
        onClick={onRetry}
      >
        {strings.retry}
      </button>
    </span>
  );
}

/**
 * The element around a lookup's grid, which the forms stylesheet fills
 * the dialog or the dropdown with. The dialog and the dropdown pin only
 * the forms' palette to the field's colour scheme, so the frame carries
 * the grid's own palette class, `gridkit-light` or `gridkit-dark`, for
 * the same scheme; the grid's menus, portalled into the body, copy it from
 * here. With no scheme the grid follows the page.
 */
export function GridFrame({
  scheme,
  children,
}: {
  readonly scheme: "light" | "dark" | null;
  readonly children: ReactNode;
}) {
  const palette =
    scheme === "dark"
      ? " gridkit-dark"
      : scheme === "light"
        ? " gridkit-light"
        : "";
  return (
    <div className={`gridkit-forms-lookup-grid-frame${palette}`}>
      {children}
    </div>
  );
}

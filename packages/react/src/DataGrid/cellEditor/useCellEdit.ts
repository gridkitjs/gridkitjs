import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CellEditState, SelectedCellRef } from "@gridkitjs/core";
import type { DataGridController } from "../useGridController";

/**
 * The cell being edited, read off `controller` and kept as one object while
 * it stays the same cell, so a change to the draft alone hands
 * `useSyncExternalStore` the same snapshot and re-renders nothing.
 */
function editedCellReader<Row>(
  controller: DataGridController<Row>,
): () => SelectedCellRef | null {
  let last: SelectedCellRef | null = null;
  return () => {
    const edit = controller.getCellEdit();
    if (edit.kind === "idle") {
      last = null;
    } else if (last?.rowId !== edit.rowId || last.columnId !== edit.columnId) {
      last = { rowId: edit.rowId, columnId: edit.columnId };
    }
    return last;
  };
}

/**
 * Which cell is being edited, or `null`: for the grid, which keeps that
 * cell's row drawn and draws the editor in the cell. It re-renders when an
 * edit starts, ends or moves to another cell, never as the user types,
 * which only the editor follows (`useCellEditState`).
 *
 * Read while drawing as well as on change: the controller drops an edit
 * whose cell it can no longer edit during `setOptions`, which calls no
 * subscriber, and this render must not draw an editor for it.
 */
export function useEditedCell<Row>(
  controller: DataGridController<Row>,
): SelectedCellRef | null {
  const [read] = useState(() => editedCellReader(controller));
  return useSyncExternalStore(controller.subscribe, read, read);
}

/**
 * Announces each refused commit's message, however the commit came (Enter,
 * Tab, focus leaving, a template, the ref): focus stays where it was, and
 * an input's changed description is not read out on its own. Starting,
 * committing and cancelling say nothing, since focus moving into a named
 * editor or back to the cell says it.
 */
export function useAnnounceCellEditRefusals<Row>(
  controller: DataGridController<Row>,
  announce: (text: string) => void,
): void {
  useEffect(() => {
    let last = controller.getCellEdit();
    return controller.subscribe(() => {
      const edit = controller.getCellEdit();
      // Each refusal is a new state, the same message again included.
      if (edit !== last && edit.kind === "invalid") {
        announce(edit.message);
      }
      last = edit;
    });
  }, [controller, announce]);
}

/**
 * Returns what an editor calls, as it goes, to hand the focus it held to the
 * grid's tab stop once the change that ended its edit is drawn: the cell
 * `tabStopCell` finds then, clamped into the rows and columns left, which is
 * not the edited cell when that cell is gone. Focused without scrolling, so
 * the rows the user scrolled to stay on screen; a tab stop whose row is not
 * drawn, outside a virtualized grid's window, takes nothing. Focus that
 * something else took meanwhile, rather than falling to the page as the
 * editor went, is left where it is.
 */
export function useFocusTabStopWhenDrawn(
  tabStopCell: () => HTMLElement | null,
): () => void {
  const asked = useRef(false);
  useLayoutEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    const cell = tabStopCell();
    const active = cell?.ownerDocument.activeElement;
    if (
      cell != null &&
      (active == null || active === cell.ownerDocument.body)
    ) {
      cell.focus({ preventScroll: true });
    }
  });
  return useCallback(() => {
    asked.current = true;
  }, []);
}

/** The whole edit, draft and refusal included: for the editor alone. */
export function useCellEditState<Row>(
  controller: DataGridController<Row>,
): CellEditState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getCellEdit,
    controller.getCellEdit,
  );
}

import { useState, useSyncExternalStore } from "react";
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
 * Which cell is being edited, or `null`: for the body, which draws the
 * editor in that cell. It re-renders when an edit starts, ends or moves to
 * another cell, never as the user types, which only the editor follows
 * (`useCellEditState`).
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

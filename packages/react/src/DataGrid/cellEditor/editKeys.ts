import {
  isCellEditable,
  type CellEditDraft,
  type GridView,
  type SelectedCellRef,
} from "@gridkitjs/core";
import { filterOperatorFamily } from "@gridkitjs/core/renderer";
import type { ColumnDefinition } from "../DataGrid";

/** What a key press says of itself, as a starting key reads it. */
export interface EditKeyPress {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  /** Pressed while an input method composes text, whose key it is. */
  readonly isComposing: boolean;
}

const CURRENT: CellEditDraft = { kind: "current" };

/**
 * A key that types nothing: the UI Events names are words of two or more
 * letters and digits, "ArrowUp", "F2", "Dead", "Process". Any other `key`
 * is the text the key types.
 */
const NAMED_KEY = /^[A-Z][A-Za-z0-9]+$/;

/**
 * Whether `press` types text: a printable key, not Space (which selects),
 * and without Ctrl or Meta, which make a shortcut of it, unless Ctrl comes
 * with Alt, which is how Windows reports AltGr.
 */
function typesCharacter(press: EditKeyPress): boolean {
  const shortcut = press.metaKey || (press.ctrlKey && !press.altKey);
  return (
    !shortcut &&
    press.key !== "" &&
    press.key !== " " &&
    !NAMED_KEY.test(press.key)
  );
}

/**
 * The draft a key pressed on a focused cell of `column` starts an edit with,
 * or `null` for a key that starts none. Enter and F2 start any editor on the
 * value the cell holds. A typed character starts a text, number or date
 * editor on that character, which the editor types into its input, and
 * Backspace or Delete start one empty; nothing is cleared until the edit
 * commits. A checkbox, a select of the column's `options` and an
 * `editTemplate` start by Enter and F2 alone.
 *
 * Whether the cell may be edited at all is the controller's to say, when
 * the draft is handed to `startCellEdit`.
 */
export function startDraftForKey<Row>(
  press: EditKeyPress,
  column: ColumnDefinition<Row>,
): CellEditDraft | null {
  if (press.isComposing) {
    return null;
  }
  const plain = !press.ctrlKey && !press.metaKey && !press.altKey;
  if ((press.key === "Enter" || press.key === "F2") && plain) {
    return press.shiftKey ? null : CURRENT;
  }
  if (
    column.editTemplate !== undefined ||
    column.options !== undefined ||
    filterOperatorFamily(column.type) === "boolean"
  ) {
    return null;
  }
  if ((press.key === "Backspace" || press.key === "Delete") && plain) {
    return { kind: "text", text: "" };
  }
  return typesCharacter(press) ? { kind: "text", text: press.key } : null;
}

/**
 * The cell Tab moves an edit to from `from`: the next editable cell of its
 * row in the order the columns are shown (`view.columns`, pinned ones at
 * their edges), or the previous one `backwards`; `null` past the row's end.
 */
export function tabTarget<Row, Node>(
  view: GridView<Row, Node>,
  from: SelectedCellRef,
  backwards: boolean,
): SelectedCellRef | null {
  const step = backwards ? -1 : 1;
  const ids = view.columns.map((entry) => entry.id);
  for (
    let index = ids.indexOf(from.columnId) + step;
    index >= 0 && index < ids.length;
    index += step
  ) {
    const cell = { rowId: from.rowId, columnId: ids[index] ?? "" };
    if (isCellEditable(view, cell)) {
      return cell;
    }
  }
  return null;
}

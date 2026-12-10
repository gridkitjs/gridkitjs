import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import {
  isCellEditable,
  resolveColumnHeaderText,
  type CellEditState,
  type FormatLocale,
} from "@gridkitjs/core";
import { focusCellEditor } from "@gridkitjs/dom";
import type { ColumnDefinition } from "../DataGrid";
import { classNames } from "../classNames";
import { isOwnEvent } from "../isOwnEvent";
import type { DataGridController } from "../useGridController";
import BuiltInEditor from "./BuiltInEditor";
import { tabTarget } from "./editKeys";
import {
  cellOf,
  editorOf,
  isClosedCombobox,
  isInEditor,
} from "./editorTargets";
import { useCellEditState } from "./useCellEdit";

/**
 * Where an editor's caret starts: after the character an edit started by
 * typing holds, or over the whole value otherwise, to be typed over.
 */
function caretFor(edit: CellEditState): "end" | "selectAll" {
  return edit.kind !== "idle" && edit.draft.kind === "text"
    ? "end"
    : "selectAll";
}

/**
 * Scrolls the cell an editor is drawn in wholly into view, to the nearest
 * edge, clear of a header, footer or pinned column stuck over it by the
 * scroll margins the grid gives its cells, which the browser's own scroll
 * to a focused or typed-in field leaves out.
 */
function scrollCellIntoView(cell: HTMLElement): void {
  cell.scrollIntoView({ block: "nearest", inline: "nearest" });
}

interface CellEditorProps<Row> {
  readonly controller: DataGridController<Row>;
  readonly columnId: string;
  readonly column: ColumnDefinition<Row>;
  readonly rowId: string;
  readonly row: Row;
  /** The cell's value as `dataSource` holds it now. */
  readonly value: unknown;
  /** The grid's `locale`, which a commit reads typed text in. */
  readonly locale: FormatLocale;
  /** Hands focus to the grid's tab stop once the change ending the edit is drawn (`useFocusTabStopWhenDrawn`). */
  readonly focusTabStop: () => void;
}

/**
 * The editor drawn over the cell being edited: the column's `editTemplate`
 * or the built-in editor for its `type` (`BuiltInEditor`), and under it the
 * message a refused commit left. It follows the edit through a subscription
 * of its own, so typing re-renders it alone, not its row, and it takes focus
 * once drawn. It ends the edit on Enter, Escape, Tab and focus leaving its
 * cell, and a template's `commit` and `cancel` are those of Enter and
 * Escape. A popup one of its controls owns, drawn elsewhere in the page (a
 * date's calendar), counts as inside it. A virtualized grid keeps its row
 * drawn while scrolled away, focus staying in it, and a key pressed in it
 * scrolls it back.
 */
export default function CellEditor<Row>({
  controller,
  columnId,
  column,
  rowId,
  row,
  value,
  locale,
  focusTabStop,
}: CellEditorProps<Row>) {
  const edit = useCellEditState(controller);
  const errorId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  /** The commit a Tab out of the grid holds until the browser has moved focus. */
  const leaving = useRef<number | null>(null);
  /** The control a built-in editor's focus starts on, once it is drawn. */
  const startControl = useRef<HTMLElement | null>(null);

  const templated = column.editTemplate !== undefined;

  // Once, as a template's edit starts: a later draft is the user's own
  // typing, whose caret the field keeps. A built-in editor focuses itself
  // once its input is ready (`onReady`).
  useEffect(() => {
    if (templated && editorRef.current !== null) {
      focusCellEditor(editorRef.current, caretFor(controller.getCellEdit()));
    }
  }, [controller, templated]);

  // An edit that ends with focus in the editor keeps focus in the grid, so
  // the arrow keys work at once; focus the user moved elsewhere stays there.
  // Committed or cancelled (Enter, Escape, a template's own commit, the
  // ref, another edit starting), focus goes back to its cell, which holds
  // the tab stop. Done while the editor is still in the document: once it
  // is gone, the browser has dropped focus to the page. A cell scrolled away
  // is brought back with it, before a virtualized grid lets its row go.
  // Ended by the grid because the cell can no longer be edited (its row left
  // the page or the data, its column was hidden, `editable` turned false),
  // focus goes to the tab stop once that change is drawn, the cell itself
  // perhaps gone, and nothing scrolls back to a row that is no longer there.
  useLayoutEffect(() => {
    const editor = editorRef.current;
    return () => {
      if (leaving.current !== null) {
        window.clearTimeout(leaving.current);
      }
      if (
        editor === null ||
        !isInEditor(editor, editor.ownerDocument.activeElement)
      ) {
        return;
      }
      if (!isCellEditable(controller.getView(), { rowId, columnId })) {
        focusTabStop();
        return;
      }
      const cell = cellOf(editor);
      cell.focus({ preventScroll: true });
      scrollCellIntoView(cell);
    };
  }, [controller, rowId, columnId, focusTabStop]);

  if (
    edit.kind === "idle" ||
    edit.rowId !== rowId ||
    edit.columnId !== columnId
  ) {
    return null;
  }
  const error = edit.kind === "invalid" ? edit.message : null;
  const label = resolveColumnHeaderText(column);
  const setDraft = controller.setCellEditDraft;
  const commit = () => {
    controller.commitCellEdit();
  };
  const cancel = controller.cancelCellEdit;

  /**
   * Tab past the row's last editable cell (or Shift+Tab before its first):
   * the browser's own Tab goes on from the cell, leaving the grid as it
   * would from there, and the edit commits once it has. Until then the
   * editor stays in the document, inert, so Tab skips it: Chromium and
   * WebKit move focus nowhere when a `<select>` the key was pressed in is
   * removed before the key's default action, which a commit drawn at once
   * would do. A refused commit brings focus back into the editor.
   */
  function leaveGrid(editor: HTMLDivElement): void {
    editor.inert = true;
    cellOf(editor).focus({ preventScroll: true });
    leaving.current = window.setTimeout(() => {
      leaving.current = null;
      if (controller.commitCellEdit() || !editor.isConnected) {
        return;
      }
      editor.inert = false;
      focusCellEditor(editor, "end", startControl.current);
    });
  }

  /**
   * Tab commits and opens the next editable cell's editor in the row, or
   * the previous one's with Shift; a refused commit stays. Past the row's
   * end it leaves the grid (`leaveGrid`).
   */
  function tab(event: KeyboardEvent<HTMLDivElement>, backwards: boolean): void {
    const next = tabTarget(
      controller.getView(),
      { rowId, columnId },
      backwards,
    );
    if (next === null) {
      leaveGrid(event.currentTarget);
      return;
    }
    event.preventDefault();
    if (controller.commitCellEdit()) {
      controller.startCellEdit(next);
    }
  }

  /** Whether `event` is a key the editor's ending keys may take. */
  function isPlainKey(event: KeyboardEvent<HTMLDivElement>): boolean {
    return (
      isOwnEvent(event) &&
      !event.nativeEvent.isComposing &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    );
  }

  /**
   * A key pressed in the editor first brings its cell back into view when
   * the grid has been scrolled away from it, focus having stayed in the
   * editor, as typing into a field does: every key, the ones a field types
   * nothing for included.
   *
   * Enter on a closed select commits, as on any other editor, rather than
   * opening its list; on an open one it picks. Taken here, ahead of the
   * select's own listener, which listens in the capture phase too.
   */
  function onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>): void {
    if (isOwnEvent(event)) {
      scrollCellIntoView(cellOf(event.currentTarget));
    }
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      isPlainKey(event) &&
      isClosedCombobox(event.target)
    ) {
      event.preventDefault();
      commit();
    }
  }

  /**
   * Enter commits, Escape cancels and Tab moves on, unless the editor took
   * the key for itself (`preventDefault`: a textarea's Enter, an open
   * popup's Escape) or an input method is composing with it. An input that
   * refuses to let Tab leave, holding text it cannot read, keeps focus, and
   * the commit says why. Every other key, and these with Ctrl, Alt or Meta,
   * stays with the editor: the grid's handlers ignore keys from inside it
   * (`isInCellEditor`). Keys pressed in a popup drawn elsewhere are the
   * popup's.
   */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (!isPlainKey(event)) {
      return;
    }
    if (event.defaultPrevented) {
      if (event.key === "Tab") {
        commit();
      }
      return;
    }
    switch (event.key) {
      case "Enter":
        event.preventDefault();
        commit();
        return;
      case "Escape":
        event.preventDefault();
        cancel();
        return;
      case "Tab":
        tab(event, event.shiftKey);
        return;
    }
  }

  /**
   * Focus leaving the cell commits; a refused commit leaves the editor open
   * and marked, focus where the user moved it. Judged a microtask later,
   * once focus has settled: React blurs an input it moves with its row and
   * focuses it again, and a window losing focus leaves it in the editor.
   * Focus moving to another of the cell's own controls, or into a popup one
   * of them owns, is no leaving.
   */
  function onBlur(event: FocusEvent<HTMLDivElement>): void {
    if (isInEditor(event.currentTarget, event.relatedTarget)) {
      return;
    }
    queueMicrotask(() => {
      const editor = editorRef.current;
      if (
        editor === null ||
        isInEditor(editor, editor.ownerDocument.activeElement)
      ) {
        return;
      }
      const open = controller.getCellEdit();
      if (
        open.kind !== "idle" &&
        open.rowId === rowId &&
        open.columnId === columnId
      ) {
        controller.commitCellEdit();
      }
    });
  }

  const control = column.editTemplate ? (
    column.editTemplate({
      value,
      row,
      rowId,
      columnId,
      label,
      draft: edit.draft,
      error,
      errorId,
      setValue: (next) => {
        setDraft({ kind: "value", value: next });
      },
      setText: (text) => {
        setDraft({ kind: "text", text });
      },
      commit,
      cancel,
    })
  ) : (
    <BuiltInEditor<Row>
      column={column}
      locale={locale}
      value={value}
      draft={edit.draft}
      label={label}
      errorId={error === null ? undefined : errorId}
      setDraft={setDraft}
      onReady={(element) => {
        startControl.current = element;
        const editor = element === null ? null : editorOf(element);
        if (editor !== null) {
          focusCellEditor(editor, "selectAll", element);
        }
      }}
    />
  );

  return (
    <div
      ref={editorRef}
      className={classNames(
        "gridkit-cell-editor",
        error === null ? "" : "is-invalid",
      )}
      onKeyDownCapture={onKeyDownCapture}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      {control}
      {error !== null && (
        <div id={errorId} className="gridkit-cell-editor-error">
          {error}
        </div>
      )}
    </div>
  );
}

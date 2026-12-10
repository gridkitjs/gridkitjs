import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import {
  formatCellEditText,
  resolveColumnHeaderText,
  type CellEditDraft,
  type CellEditState,
  type ColumnType,
  type FormatLocale,
} from "@gridkitjs/core";
import {
  filterOperatorFamily,
  formatFilterOperand,
  parseFilterOperand,
} from "@gridkitjs/core/renderer";
import { focusCellEditor } from "@gridkitjs/dom";
import {
  instantFromDate,
  runtimeTimeZone,
  wallClockOf,
} from "@gridkitjs/forms-core";
import type { ColumnDefinition } from "../DataGrid";
import { classNames } from "../classNames";
import type { DataGridController } from "../useGridController";
import { tabTarget } from "./editKeys";
import { useCellEditState } from "./useCellEdit";

/** The cell an editor is drawn in. */
function cellOf(editor: HTMLElement): HTMLElement {
  return editor.closest<HTMLElement>("[data-gridkit-column]") ?? editor;
}

type InputType = "text" | "date" | "datetime-local" | "checkbox";

/**
 * The `<input>` type a column of `type` is edited in. Numbers take a text
 * field rather than `type="number"`: no spinner or wheel changes the value,
 * and the caret can be placed in it.
 */
function inputType(type: ColumnType | undefined): InputType {
  switch (filterOperatorFamily(type)) {
    case "text":
    case "number":
      return "text";
    case "date":
      return type === "date" ? "date" : "datetime-local";
    case "boolean":
      return "checkbox";
  }
}

/**
 * The ISO text a native date or date-time field holds for `value`: the
 * local day, or the wall clock in the zone the column reads date-times in
 * (`format.timeZone`, else the runtime's). Empty for a value naming no date.
 */
function isoDateText<Row>(
  value: unknown,
  column: ColumnDefinition<Row>,
): string {
  if (!(
    value instanceof Date ||
    typeof value === "string" ||
    typeof value === "number"
  )) {
    return "";
  }
  const { type } = column;
  const text = formatFilterOperand(value, type);
  if (type === "date") {
    return text;
  }
  const moment = parseFilterOperand(text, type);
  if (!(moment instanceof Date)) {
    return "";
  }
  const format: Intl.DateTimeFormatOptions | undefined = column.format;
  return wallClockOf(
    instantFromDate(moment),
    format?.timeZone ?? runtimeTimeZone(),
  );
}

/**
 * The text a built-in field shows for `value`, in the form a commit reads
 * back. A text field writes it as `formatCellEditText` does, in the grid's
 * `locale` with the column's `format`. A native date or date-time field
 * takes ISO text whatever the locale, which `parseCellText` reads in every
 * locale too.
 */
function fieldText<Row>(
  value: unknown,
  kind: InputType,
  column: ColumnDefinition<Row>,
  locale: FormatLocale,
): string {
  return kind === "date" || kind === "datetime-local"
    ? isoDateText(value, column)
    : formatCellEditText(value, column.type, {
        locale,
        format: column.format,
      });
}

/**
 * The text a draft stands for in a built-in field. Input the browser could
 * not read shows as empty, which is what such a field already reports as
 * its value, so drawing it leaves the half-typed input alone.
 */
function draftText<Row>(
  draft: CellEditDraft,
  value: unknown,
  kind: InputType,
  column: ColumnDefinition<Row>,
  locale: FormatLocale,
): string {
  switch (draft.kind) {
    case "current":
      return fieldText(value, kind, column, locale);
    case "text":
      return draft.text;
    case "value":
      return fieldText(draft.value, kind, column, locale);
    case "unreadable":
      return "";
  }
}

/** What a built-in field holds, as a draft. */
function fieldDraft(input: HTMLInputElement): CellEditDraft {
  return input.validity.badInput
    ? { kind: "unreadable" }
    : { kind: "text", text: input.value };
}

interface BuiltInEditorProps<Row> {
  readonly column: ColumnDefinition<Row>;
  /** The grid's `locale`, which a commit reads the text in. */
  readonly locale: FormatLocale;
  readonly value: unknown;
  readonly draft: CellEditDraft;
  readonly label: string;
  /** The message's id while the last commit was refused, else `undefined`. */
  readonly errorId: string | undefined;
  readonly setDraft: (draft: CellEditDraft) => void;
}

/**
 * The editor for a column without an `editTemplate`, by its `type`: a text
 * field (with a numeric keyboard for numbers), a date or date-time field, or
 * a checkbox. Each change becomes the draft; a date field the browser cannot
 * read yet (`validity.badInput`) becomes an `unreadable` one, which a commit
 * refuses rather than reading as blank.
 */
function BuiltInEditor<Row>({
  column,
  locale,
  value,
  draft,
  label,
  errorId,
  setDraft,
}: BuiltInEditorProps<Row>) {
  const { type } = column;
  const kind = inputType(type);
  const text = draftText(draft, value, kind, column, locale);
  const shared = {
    className: "gridkit-cell-editor-input",
    "aria-label": label,
    "aria-invalid": errorId === undefined ? undefined : true,
    "aria-describedby": errorId,
  };
  if (kind === "checkbox") {
    return (
      <input
        {...shared}
        type="checkbox"
        checked={text === "true"}
        onChange={(event) => {
          setDraft({ kind: "value", value: event.currentTarget.checked });
        }}
      />
    );
  }
  return (
    <input
      {...shared}
      type={kind}
      inputMode={
        filterOperatorFamily(type) === "number" ? "decimal" : undefined
      }
      autoComplete="off"
      value={text}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        setDraft(fieldDraft(event.currentTarget));
      }}
      // A date field reports no change while it goes from empty to half
      // typed, its value staying "", so the keys are what show it.
      onKeyUp={(event) => {
        if (
          event.currentTarget.validity.badInput !==
          (draft.kind === "unreadable")
        ) {
          setDraft(fieldDraft(event.currentTarget));
        }
      }}
    />
  );
}

/**
 * Where an editor's caret starts: after the character an edit started by
 * typing holds, or over the whole value otherwise, to be typed over.
 */
function caretFor(edit: CellEditState): "end" | "selectAll" {
  return edit.kind !== "idle" && edit.draft.kind === "text"
    ? "end"
    : "selectAll";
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
}

/**
 * The editor drawn over the cell being edited: the column's `editTemplate`
 * or the built-in editor for its `type`, and under it the message a refused
 * commit left. It follows the edit through a subscription of its own, so
 * typing re-renders it alone, not its row, and it takes focus once drawn.
 * It ends the edit on Enter, Escape, Tab and focus leaving its cell, and a
 * template's `commit` and `cancel` are those of Enter and Escape.
 */
export default function CellEditor<Row>({
  controller,
  columnId,
  column,
  rowId,
  row,
  value,
  locale,
}: CellEditorProps<Row>) {
  const edit = useCellEditState(controller);
  const errorId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  /** The commit a Tab out of the grid holds until the browser has moved focus. */
  const leaving = useRef<number | null>(null);

  // Once, as the edit starts: a later draft is the user's own typing, whose
  // caret the field keeps.
  useEffect(() => {
    if (editorRef.current !== null) {
      focusCellEditor(editorRef.current, caretFor(controller.getCellEdit()));
    }
  }, [controller]);

  // However the edit ends with focus in the editor (Enter, Escape, a
  // template's own commit, the ref, a change that cancels it), focus goes
  // back to its cell, which holds the tab stop, so the arrow keys work at
  // once. Done while the editor is still in the document: once it is gone,
  // the browser has dropped focus to the page. Focus the user moved
  // elsewhere stays there.
  useLayoutEffect(() => {
    const editor = editorRef.current;
    return () => {
      if (leaving.current !== null) {
        window.clearTimeout(leaving.current);
      }
      if (editor?.contains(editor.ownerDocument.activeElement) === true) {
        cellOf(editor).focus({ preventScroll: true });
      }
    };
  }, []);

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
      focusCellEditor(editor, "end");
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

  /**
   * Enter commits, Escape cancels and Tab moves on, unless the editor took
   * the key for itself (`preventDefault`, a textarea's Enter) or an input
   * method is composing with it. Every other key, and these with Ctrl, Alt
   * or Meta, stays with the editor: the grid's handlers ignore keys from
   * inside it (`isInCellEditor`).
   */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    ) {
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
   * Focus moving to another of the cell's own controls is no leaving.
   */
  function onBlur(event: FocusEvent<HTMLDivElement>): void {
    const to = event.relatedTarget;
    if (to instanceof Node && cellOf(event.currentTarget).contains(to)) {
      return;
    }
    queueMicrotask(() => {
      const editor = editorRef.current;
      if (
        editor === null ||
        cellOf(editor).contains(editor.ownerDocument.activeElement)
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
    />
  );

  return (
    <div
      ref={editorRef}
      className={classNames(
        "gridkit-cell-editor",
        error === null ? "" : "is-invalid",
      )}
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

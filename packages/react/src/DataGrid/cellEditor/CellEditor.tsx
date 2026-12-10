import { useEffect, useId, useRef, type ChangeEvent } from "react";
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
import { useCellEditState } from "./useCellEdit";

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

  // Once, as the edit starts: a later draft is the user's own typing, whose
  // caret the field keeps.
  useEffect(() => {
    if (editorRef.current !== null) {
      focusCellEditor(editorRef.current, caretFor(controller.getCellEdit()));
    }
  }, [controller]);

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
      commit: () => {
        controller.commitCellEdit();
      },
      cancel: controller.cancelCellEdit,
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

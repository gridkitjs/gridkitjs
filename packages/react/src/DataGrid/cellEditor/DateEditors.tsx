import { DateInput, DateTimeInput } from "@gridkitjs/forms";
import type { DefinedInput } from "@gridkitjs/forms/renderer";
import {
  controlProps,
  useEditorInput,
  valueDraft,
  type EditorInputProps,
} from "./editorInput";
import {
  cellOfInstant,
  cellOfPlainDate,
  instantOfCell,
  plainDateOfCell,
} from "./editorValues";

/*
 * Loaded on its own, through `loadDateEditors`: everything here, and the
 * calendar its inputs bring, stays out of the grid's bundle.
 */

/** A day, in a `DateInput` written in the locale's order, its calendar a press away. */
export function DateEditor({
  kind,
  ...props
}: EditorInputProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "date" }>;
}) {
  const { type, value } = props;
  const input = useEditorInput(props, {
    valueOf: (cell) => plainDateOfCell(cell, type),
    draftOf: (handle) =>
      valueDraft(handle, (day) => cellOfPlainDate(day, value, type)),
  });
  return (
    <DateInput
      {...controlProps(props)}
      {...input}
      displayFormat={kind.displayFormat}
      revertOnEscape={false}
    />
  );
}

/** A moment, in a `DateTimeInput` showing it in the column's time zone. */
export function DateTimeEditor({
  kind,
  ...props
}: EditorInputProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "dateTime" }>;
}) {
  const { type, value } = props;
  const input = useEditorInput(props, {
    valueOf: (cell) => instantOfCell(cell, type),
    draftOf: (handle) =>
      valueDraft(handle, (moment) => cellOfInstant(moment, value, type)),
  });
  return (
    <DateTimeInput
      {...controlProps(props)}
      {...input}
      valueType="instant"
      timeZone={kind.timeZone}
      displayFormat={kind.displayFormat}
      revertOnEscape={false}
    />
  );
}

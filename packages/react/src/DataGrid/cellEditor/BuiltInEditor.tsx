import { Suspense, use } from "react";
import { formatCellEditText, type FormatLocale } from "@gridkitjs/core";
import {
  Checkbox,
  NumberInput,
  PercentInput,
  Select,
  TextInput,
  type ChoiceOption,
  type OptionKey,
} from "@gridkitjs/forms";
import {
  definedInput,
  FormsScope,
  type DefinedInput,
} from "@gridkitjs/forms/renderer";
import type { ColumnDefinition } from "../DataGrid";
import {
  controlProps,
  useEditorInput,
  valueDraft,
  type EditorInputProps,
} from "./editorInput";
import { numberOfCell } from "./editorValues";
import { loadDateEditors, loadedDateEditors } from "./loadDateEditors";

/**
 * A text field. With `parsed` its text is the draft, for the column's
 * `valueParser` to read on commit; otherwise the text it holds is the value.
 */
function TextEditor({
  cellText,
  parsed,
  ...props
}: EditorInputProps & {
  /** The text a cell's value is edited as. */
  readonly cellText: (cell: unknown) => string;
  readonly parsed: boolean;
}) {
  const input = useEditorInput<string>(props, {
    valueOf: (cell) => {
      const text = cellText(cell);
      return text === "" ? null : text;
    },
    draftOf: (handle) =>
      parsed
        ? { kind: "text", text: handle.getText() }
        : valueDraft(handle, (text) => text ?? ""),
  });
  return (
    <TextInput {...controlProps(props)} {...input} revertOnEscape={false} />
  );
}

function NumberEditor({
  kind,
  ...props
}: EditorInputProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "number" | "percent" }>;
}) {
  const { type } = props;
  const input = useEditorInput<number>(props, {
    valueOf: (cell) => numberOfCell(cell, type),
    draftOf: (handle) => valueDraft(handle, (number) => number),
  });
  const number = {
    ...controlProps(props),
    ...input,
    revertOnEscape: false,
  };
  return kind.kind === "percent" ? (
    <PercentInput {...number} {...kind.digits} />
  ) : (
    <NumberInput {...number} {...kind.number} />
  );
}

/** A select-only `Select` of the column's `options`, holding the option the cell's value is. */
function OptionsEditor({
  options,
  ...props
}: EditorInputProps & { readonly options: readonly ChoiceOption[] }) {
  const input = useEditorInput<OptionKey>(props, {
    valueOf: (cell) =>
      options.find((option) => Object.is(option.value, cell))?.value ?? null,
    draftOf: (handle) => valueDraft(handle, (key) => key),
  });
  return <Select {...controlProps(props)} {...input} options={options} />;
}

/** A checkbox, which a flip changes without committing; a blank cell's is indeterminate. */
function CheckboxEditor(props: EditorInputProps) {
  const input = useEditorInput<boolean>(props, {
    valueOf: (cell) => (typeof cell === "boolean" ? cell : null),
    draftOf: (handle) => valueDraft(handle, (checked) => checked),
  });
  return <Checkbox {...controlProps(props)} {...input} />;
}

/**
 * A date or date-time editor. Their inputs carry the calendar, so they load
 * apart from the grid, as soon as a grid that can edit a date cell is drawn
 * (`GridBody`); an edit started before they are here draws nothing until
 * they are.
 */
function DateEditor({
  kind,
  ...props
}: EditorInputProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "date" | "dateTime" }>;
}) {
  const editors = loadedDateEditors() ?? use(loadDateEditors());
  return kind.kind === "date" ? (
    <editors.DateEditor {...props} kind={kind} />
  ) : (
    <editors.DateTimeEditor {...props} kind={kind} />
  );
}

/**
 * The editor for a column without an `editTemplate`: the forms input a form
 * field of the same definition takes (`definedInput`), from its `type`,
 * `format` and `options`, apart from any form around the grid, in the
 * grid's `locale`. A column with a `valueParser` and no `options` edits its
 * text in a text field. The input shows no message of its own: the commit
 * judges the value, and its message hangs under the editor.
 */
export default function BuiltInEditor<Row>({
  column,
  locale,
  ...props
}: Omit<EditorInputProps, "type"> & {
  readonly column: ColumnDefinition<Row>;
  /** The grid's `locale`, which the input reads and writes in. */
  readonly locale: FormatLocale;
}) {
  const { type, format, options, valueParser } = column;
  const editor: EditorInputProps = { ...props, type };
  const input = definedInput({ type, format, options });
  const cellText = (cell: unknown) =>
    formatCellEditText(cell, type, { locale, format });

  function draw() {
    if (input.kind !== "select" && valueParser !== undefined) {
      return <TextEditor {...editor} cellText={cellText} parsed />;
    }
    switch (input.kind) {
      case "select":
        return <OptionsEditor {...editor} options={input.options} />;
      case "text":
        return <TextEditor {...editor} cellText={cellText} parsed={false} />;
      case "number":
      case "percent":
        return <NumberEditor {...editor} kind={input} />;
      case "date":
      case "dateTime":
        return (
          <Suspense fallback={null}>
            <DateEditor {...editor} kind={input} />
          </Suspense>
        );
      case "checkbox":
        return <CheckboxEditor {...editor} />;
    }
  }

  return (
    <FormsScope
      locale={locale}
      density="compact"
      showMessages="submit"
      embedded
    >
      {draw()}
    </FormsScope>
  );
}

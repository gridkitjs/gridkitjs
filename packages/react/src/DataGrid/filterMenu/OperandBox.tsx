import { use } from "react";
import type {
  ColumnDefinition,
  FilterOperator,
  GridMessages,
} from "@gridkitjs/core";
import {
  filterOperatorFamily,
  formatFilterOperand,
} from "@gridkitjs/core/renderer";
import {
  NumberInput,
  PercentInput,
  Select,
  TextInput,
  type ChoiceOption,
} from "@gridkitjs/forms";
import { definedInput, type DefinedInput } from "@gridkitjs/forms/renderer";
import { loadDateOperandBoxes } from "./loadDateOperandBoxes";
import {
  controlProps,
  useOperandBox,
  type OperandBoxProps,
} from "./operandBoxParts";
import { numberFromText, textFromNumber } from "./operandText";

/** The forms input an operand is drawn in, with what its column sets on it. */
export type OperandKind =
  | {
      readonly kind: "choice";
      readonly options: readonly ChoiceOption<string>[];
    }
  | Extract<
      DefinedInput,
      { readonly kind: "text" | "number" | "percent" | "date" | "dateTime" }
    >;

/**
 * The input an operand of `operator` on `column` is drawn in: a select of
 * the column's `options` for equals and does not equal, a select of true
 * and false on a boolean column, and otherwise the input a form field of
 * the column's `type` and `format` takes (`definedInput`), its digits,
 * currency, display format and time zone with it.
 */
export function operandKind(
  column: Pick<
    ColumnDefinition<unknown, unknown>,
    "type" | "format" | "options"
  >,
  operator: FilterOperator,
  messages: GridMessages,
): OperandKind {
  const { type, format, options } = column;
  if (options !== undefined && (operator === "eq" || operator === "ne")) {
    return {
      kind: "choice",
      options: options.map((option) => ({
        // As the draft writes an operand of the column's type, so a
        // condition set in code reopens on its option.
        value:
          typeof option.value === "bigint"
            ? String(option.value)
            : formatFilterOperand(option.value, type),
        label: option.label,
      })),
    };
  }
  if (filterOperatorFamily(type) === "boolean") {
    return {
      kind: "choice",
      options: [
        { value: "true", label: messages.booleanTrue },
        { value: "false", label: messages.booleanFalse },
      ],
    };
  }
  const input = definedInput({ type, format });
  return input.kind === "select" || input.kind === "checkbox"
    ? { kind: "text" }
    : input;
}

function textOf(text: string): string | null {
  return text === "" ? null : text;
}

function TextBox(props: OperandBoxProps) {
  const { handleRef, change } = useOperandBox(props, textOf);
  return (
    <TextInput
      {...controlProps(props)}
      handleRef={handleRef}
      value={textOf(props.text)}
      onChange={(event) => {
        change(event.value ?? "");
      }}
    />
  );
}

/**
 * A select of `options`, keyed by their canonical text. Empty to start
 * with, as a text box is, so a second condition left alone is dropped
 * rather than applied.
 */
function ChoiceBox({
  options,
  ...props
}: OperandBoxProps & { readonly options: readonly ChoiceOption<string>[] }) {
  const { handleRef, change } = useOperandBox(props, textOf);
  return (
    <Select
      {...controlProps(props)}
      handleRef={handleRef}
      options={options}
      clearable
      value={textOf(props.text)}
      onChange={(event) => {
        change(event.value ?? "");
      }}
    />
  );
}

function NumberBox({
  kind,
  ...props
}: OperandBoxProps & {
  readonly kind: Extract<OperandKind, { readonly kind: "number" | "percent" }>;
}) {
  const { type } = props;
  const { handleRef, change } = useOperandBox(props, (text) =>
    numberFromText(text, type),
  );
  const number = {
    ...controlProps(props),
    handleRef,
    value: numberFromText(props.text, type),
    onChange: (event: { readonly value: number | null }) => {
      change(textFromNumber(event.value, type));
    },
  };
  return kind.kind === "percent" ? (
    <PercentInput {...number} {...kind.digits} />
  ) : (
    <NumberInput {...number} {...kind.number} />
  );
}

/**
 * A date or date-and-time box. Their inputs carry the calendar, so they
 * load apart from the grid, on the first menu of a date column; that menu
 * waits for them (`FilterMenu`), so they are here by the time a box draws.
 */
function DateBox({
  kind,
  ...props
}: OperandBoxProps & {
  readonly kind: Extract<OperandKind, { readonly kind: "date" | "dateTime" }>;
}) {
  const boxes = use(loadDateOperandBoxes());
  return kind.kind === "date" ? (
    <boxes.DateOperandBox {...props} kind={kind} />
  ) : (
    <boxes.DateTimeOperandBox {...props} kind={kind} />
  );
}

/** A condition's value box: the forms input `kind` names, holding `text`. */
export default function OperandBox({
  kind,
  ...props
}: OperandBoxProps & { readonly kind: OperandKind }) {
  switch (kind.kind) {
    case "choice":
      return <ChoiceBox {...props} options={kind.options} />;
    case "text":
      return <TextBox {...props} />;
    case "number":
    case "percent":
      return <NumberBox {...props} kind={kind} />;
    case "date":
    case "dateTime":
      return <DateBox {...props} kind={kind} />;
  }
}

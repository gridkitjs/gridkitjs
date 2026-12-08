import {
  parsed,
  requiredRule,
  type FieldDefinition,
  type Formatter,
  type Instant,
  type OptionKey,
  type Parser,
  type PlainDate,
  type Validator,
} from "@gridkitjs/forms-core";
import { useMemo, type Ref } from "react";
import { Select, type ChoiceHandle } from "../choice/Select";
import { DateInput } from "../date/DateInput";
import { DateTimeInput } from "../date/DateTimeInput";
import type { FieldHandlers } from "../events";
import { Field, type FieldProps } from "../field/Field";
import { NumberInput } from "../number/NumberInput";
import { PercentInput } from "../number/PercentInput";
import { TextInput } from "../text/TextInput";
import { Checkbox } from "../toggle/Checkbox";
import type { InputHandle } from "../useFieldInput";
import { definedInput, type DefinedInput } from "./definedInput";

/** The value a form field of the field type `T` holds. */
type TypeValue<T> = T extends "number" | "decimal" | "currency" | "percent"
  ? number
  : T extends "date"
    ? PlainDate
    : T extends "dateTime" | "time"
      ? Instant
      : T extends "boolean"
        ? boolean
        : string;

/**
 * The value a `DefinedField` of the definition `D` holds: one of its
 * options' keys when it has `options`, otherwise by its `type`, a `number`
 * for `"number"`, `"decimal"`, `"currency"` and `"percent"`, a `PlainDate`
 * for `"date"`, an `Instant` for `"dateTime"` and `"time"`, a `boolean` for
 * `"boolean"`, and a `string` for `"string"` or none. A definition typed
 * only as `FieldDefinition<Row>`, whose `type` may be any, holds any of them.
 */
export type DefinedValue<D extends FieldDefinition<never>> = D extends {
  readonly options: readonly { readonly value: infer K }[];
}
  ? K
  : D extends { readonly type?: infer T }
    ? TypeValue<T>
    : string;

/** What every input a definition may pick takes, for a value of `V`. */
interface DefinedInputProps<V> extends Omit<FieldHandlers<V>, "onBeforeInput"> {
  /** Present, `null` included, means controlled. */
  readonly value?: V | null | undefined;
  /** The value of an uncontrolled field at first, and what `reset` returns to. */
  readonly defaultValue?: V | null | undefined;
  /** Submits the value under this name, through a hidden input. */
  readonly name?: string | undefined;
  /** The `id` of a `<form>` elsewhere in the page that the value belongs to. */
  readonly form?: string | undefined;
  readonly handleRef?: Ref<InputHandle<V>> | undefined;
}

/**
 * `D` is the definition, whose own literal types (its `type`, its options'
 * keys) give the value its type. `Row` is the record its functions take,
 * read from them or from `row`, and `unknown` when neither names one.
 */
export interface DefinedFieldProps<
  D extends FieldDefinition<never>,
  Row = unknown,
>
  extends
    DefinedInputProps<DefinedValue<D>>,
    Pick<
      FieldProps,
      | "description"
      | "help"
      | "message"
      | "labelPosition"
      | "labelWidth"
      | "necessityIndicator"
      | "showMessages"
      | "density"
      | "mode"
      | "readOnly"
      | "disabled"
      | "span"
      | "id"
      | "className"
      | "style"
    > {
  /** The field: its label, the input its type picks, its format and rules. */
  readonly definition: D &
    Pick<FieldDefinition<Row>, "valueFormatter" | "valueParser" | "validate">;
  /**
   * The record being edited, handed to the definition's `valueFormatter`,
   * `valueParser` and `validate`. Left out for a record not made yet, they
   * receive `undefined`.
   */
  readonly row?: Row | undefined;
}

/**
 * `props` as the props of an input holding `V`. The definition picks the
 * input and, through `DefinedValue`, the value type the app gives the
 * field, so the two agree; the types cannot follow the switch on the
 * definition that says so.
 */
function valueTyped<V>(
  props: DefinedInputProps<unknown>,
): DefinedInputProps<V> {
  return props as unknown as DefinedInputProps<V>;
}

/**
 * The definition's `valueParser` as the `parse` of an input holding `V`:
 * it reads every text, and `undefined` from it is an empty value. Its
 * `valueFormatter` as the input's `format`, for the text shown while the
 * input has no focus; the text to edit, and an empty value's, stay the
 * input's own.
 */
function definedText<V, Row>(
  definition: FieldDefinition<Row>,
  row: Row | undefined,
): { readonly parse?: Parser<V>; readonly format?: Formatter<V> } {
  const { valueParser, valueFormatter } = definition;
  return {
    ...(valueParser !== undefined && {
      // The parser reads the field's value, which `DefinedValue` types.
      parse: (text) => parsed((valueParser(text, row) ?? null) as V | null),
    }),
    ...(valueFormatter !== undefined && {
      format: (value, context) =>
        context.purpose === "display" && value !== null
          ? valueFormatter(value, row)
          : context.defaultFormat(value),
    }),
  };
}

/**
 * The definition's `validate` as the input's validator. A checkbox holds
 * `true` or `false` once flipped, so `required` there refuses only `null`,
 * the grid's empty cell, rather than asking for a tick.
 */
function definedValidators<Row>(
  definition: FieldDefinition<Row>,
  row: Row | undefined,
  input: DefinedInput,
): readonly Validator<unknown>[] {
  const { validate, required } = definition;
  return [
    ...(input.kind === "checkbox" && required === true
      ? [requiredRule<unknown>()]
      : []),
    ...(validate === undefined
      ? []
      : [(value: unknown) => validate(value, row)]),
  ];
}

/** The input `input` names, holding the field's value. */
function DefinedControl<Row>({
  input,
  definition,
  row,
  props,
}: {
  readonly input: DefinedInput;
  readonly definition: FieldDefinition<Row>;
  readonly row: Row | undefined;
  readonly props: DefinedInputProps<unknown>;
}) {
  const validate = definedValidators(definition, row, input);
  switch (input.kind) {
    case "select": {
      const { handleRef, ...rest } = valueTyped<OptionKey>(props);
      return (
        <Select
          {...rest}
          validate={validate}
          options={input.options}
          // A select's handle is an `InputHandle` with more on it.
          handleRef={handleRef as Ref<ChoiceHandle<OptionKey>> | undefined}
        />
      );
    }
    case "number":
      return (
        <NumberInput
          {...valueTyped<number>(props)}
          {...definedText<number, Row>(definition, row)}
          {...input.number}
          validate={validate}
        />
      );
    case "percent":
      return (
        <PercentInput
          {...valueTyped<number>(props)}
          {...definedText<number, Row>(definition, row)}
          {...input.digits}
          validate={validate}
        />
      );
    case "date":
      return (
        <DateInput
          {...valueTyped<PlainDate>(props)}
          {...definedText<PlainDate, Row>(definition, row)}
          displayFormat={input.displayFormat}
          validate={validate}
        />
      );
    case "dateTime":
      return (
        <DateTimeInput
          {...valueTyped<Instant>(props)}
          {...definedText<Instant, Row>(definition, row)}
          valueType="instant"
          timeZone={input.timeZone}
          displayFormat={input.displayFormat}
          validate={validate}
        />
      );
    case "checkbox":
      return <Checkbox {...valueTyped<boolean>(props)} validate={validate} />;
    case "text":
      return (
        <TextInput
          {...valueTyped<string>(props)}
          {...definedText<string, Row>(definition, row)}
          validate={validate}
        />
      );
  }
}

/**
 * A form field drawn from a `FieldDefinition`, the one a grid column
 * spreads: a `Field` labelled with its `label` around the input its `type`
 * picks (`DefinedValue` names the value each holds), written with its
 * `format`, refusing an empty value when `required` and what `validate`
 * refuses, and reading and writing text through `valueParser` and
 * `valueFormatter`. A definition with `options` is a select of them.
 *
 * `row` is handed to the definition's functions, as a grid hands them the
 * cell's row. The value, the events and the field's own props are passed
 * on, so it is used as any input is, controlled or not, inside a `Form`.
 */
export function DefinedField<D extends FieldDefinition<never>, Row = unknown>({
  definition,
  row,
  description,
  help,
  message,
  labelPosition,
  labelWidth,
  necessityIndicator,
  showMessages,
  density,
  mode,
  readOnly,
  disabled,
  span,
  id,
  className,
  style,
  ...props
}: DefinedFieldProps<D, Row>) {
  const { type, format, options } = definition;
  const input = useMemo(
    () => definedInput({ type, format, options }),
    [type, format, options],
  );

  return (
    <Field
      label={definition.label}
      required={input.kind !== "checkbox" && definition.required === true}
      description={description}
      help={help}
      message={message}
      labelPosition={labelPosition}
      labelWidth={labelWidth}
      necessityIndicator={necessityIndicator}
      showMessages={showMessages}
      density={density}
      mode={mode}
      readOnly={readOnly}
      disabled={disabled}
      span={span}
      id={id}
      className={className}
      style={style}
    >
      <DefinedControl
        input={input}
        definition={definition}
        row={row}
        props={props as DefinedInputProps<unknown>}
      />
    </Field>
  );
}

import {
  fieldNumberOptions,
  runtimeTimeZone,
  type ChoiceOption,
  type FieldDefinition,
  type NumberOptions,
} from "@gridkitjs/forms-core";
import type { NumberInputProps } from "../number/NumberInput";
import type { PercentInputProps } from "../number/PercentInput";

/** The digits a number field writes and keeps, which every number input takes. */
export type DefinedDigits = Pick<
  PercentInputProps,
  | "minimumFractionDigits"
  | "maximumFractionDigits"
  | "roundingMode"
  | "useGrouping"
  | "numberingSystem"
>;

/** A number field's digits, and the currency or unit drawn beside it. */
export type DefinedNumber = DefinedDigits &
  Pick<
    NumberInputProps,
    "currency" | "currencyDisplay" | "unit" | "unitDisplay"
  >;

/** The input a field definition is drawn with, and what its type and format set on it. */
export type DefinedInput =
  | { readonly kind: "select"; readonly options: readonly ChoiceOption[] }
  | { readonly kind: "text" }
  | { readonly kind: "number"; readonly number: DefinedNumber }
  | { readonly kind: "percent"; readonly digits: DefinedDigits }
  | {
      readonly kind: "date";
      readonly displayFormat: Intl.DateTimeFormatOptions | undefined;
    }
  | {
      readonly kind: "dateTime";
      readonly displayFormat: Intl.DateTimeFormatOptions | undefined;
      readonly timeZone: string;
    }
  | { readonly kind: "checkbox" };

/**
 * The number input for `options`: a `PercentInput` for a percent, whose
 * value is the fraction, otherwise a `NumberInput`, with the currency or
 * unit its style names. As in `Intl`, a currency or unit without its style
 * is not drawn.
 */
function numberInput({
  style,
  currency,
  currencyDisplay,
  unit,
  unitDisplay,
  minimumFractionDigits,
  maximumFractionDigits,
  roundingMode,
  useGrouping,
  numberingSystem,
}: NumberOptions): DefinedInput {
  const digits: DefinedDigits = {
    minimumFractionDigits,
    maximumFractionDigits,
    roundingMode,
    useGrouping,
    numberingSystem,
  };
  if (style === "percent") {
    return { kind: "percent", digits };
  }
  return {
    kind: "number",
    number: {
      ...digits,
      ...(style === "currency" && { currency, currencyDisplay }),
      ...(style === "unit" && { unit, unitDisplay }),
    },
  };
}

/**
 * The input a definition picks, the grid's column types mapped onto the
 * forms inputs:
 *
 * - With `options`, a select-only `Select` of them, whatever the `type`.
 * - `"number"`, `"decimal"` and `"currency"`: a `NumberInput` holding a
 *   JS number, with `fieldNumberOptions`' digits and currency, as a grid
 *   cell is written. `"percent"`: a `PercentInput`, the value the fraction.
 * - `"date"`: a `DateInput` holding a `PlainDate`, displayed with `format`.
 * - `"dateTime"` and `"time"`: a `DateTimeInput` holding an `Instant`, in
 *   `format.timeZone` or the runtime's zone, since a grid's `time` column
 *   holds moments too.
 * - `"boolean"`: a `Checkbox`.
 * - `"string"` or no type: a `TextInput`.
 */
export function definedInput(
  definition: Pick<FieldDefinition<unknown>, "type" | "format" | "options">,
): DefinedInput {
  const { type, format, options } = definition;
  if (options !== undefined) {
    return { kind: "select", options };
  }
  switch (type) {
    case "number":
    case "decimal":
    case "currency":
    case "percent":
      return numberInput(fieldNumberOptions(type, format));
    case "date":
      return { kind: "date", displayFormat: format };
    case "dateTime":
    case "time": {
      const displayFormat: Intl.DateTimeFormatOptions | undefined = format;
      return {
        kind: "dateTime",
        displayFormat,
        timeZone: displayFormat?.timeZone ?? runtimeTimeZone(),
      };
    }
    case "boolean":
      return { kind: "checkbox" };
    default:
      return { kind: "text" };
  }
}

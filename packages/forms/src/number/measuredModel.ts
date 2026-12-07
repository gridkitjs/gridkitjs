import {
  formatNumber,
  numberAffixes,
  numberFractionDigits,
  type ChoiceOption,
  type Measured,
  type NumberAffixes,
  type NumberDetails,
  type NumberLike,
  type NumberOptions,
  type ParseResult,
  type PartOptions,
  type Validator,
} from "@gridkitjs/forms-core";
import { useMemo } from "react";

/**
 * What `AmountInput` and `QuantityInput` add to every event: the number's
 * details, its `formatted` text with the currency or unit, and which part
 * changed: the number or the code typed or chosen in, `"all"` for a value
 * set whole, and on a commit the part that differs from the last commit
 * (`"all"` when both do, `null` when neither does).
 */
export interface CombinedDetails<Part extends string> extends NumberDetails {
  readonly changedPart: Part | "all" | null;
}

/** How the numbers of one currency or unit are written. */
export interface CodeFormat {
  /** The full text's options: display mode, `aria-valuetext`, `formatted`. */
  readonly full: NumberOptions;
  /** A unit Intl does not know: its label, written after the number. `null` otherwise. */
  readonly label: string | null;
}

/** A no-break space: a custom unit's label never wraps away from its number. */
const NO_BREAK_SPACE = " ";

/**
 * The options the number part types and writes with: plain digits, with
 * the code's fraction digits. The currency or unit is drawn beside it, or
 * chosen in the picker, so its text never carries one.
 */
export function editOptions(format: CodeFormat): NumberOptions {
  const digits = numberFractionDigits(format.full);
  return {
    ...format.full,
    style: "decimal",
    currency: undefined,
    unit: undefined,
    minimumFractionDigits: digits.minimum,
    maximumFractionDigits: digits.maximum ?? undefined,
  };
}

/** `value` with its currency or unit, as display mode writes it: "1.234,50 €", "12,5 kg", "3 pallets". */
export function fullText(value: NumberLike, format: CodeFormat): string {
  const text = formatNumber(value, format.full, "full");
  return format.label === null ? text : text + NO_BREAK_SPACE + format.label;
}

/** The currency sign or unit drawn beside the number of a fixed code. */
export function codeAffixes(format: CodeFormat): NumberAffixes {
  return format.label === null
    ? numberAffixes(format.full)
    : { prefix: "", suffix: format.label };
}

export const NO_AFFIXES: NumberAffixes = { prefix: "", suffix: "" };

/** The code part's reading and writing: the code is its own text. */
export const CODE_PART: PartOptions<string, Event> = {
  defaultParse: (text) => ({ kind: "value", value: text === "" ? null : text }),
  defaultFormat: (code) => code ?? "",
};

/** The number takes the value's rounding as soon as a new code makes it. */
export const FOLLOW_NUMBER: readonly "number"[] = ["number"];

/** A reading of a number and its code, as the input's value. */
export function wrapReading<M, V extends number | string>(
  read: ParseResult<Measured<V>>,
  wrap: (measured: Measured<V>) => M,
): ParseResult<M> {
  if (read.kind === "unreadable") {
    return read;
  }
  return {
    kind: "value",
    value: read.value === null ? null : wrap(read.value),
  };
}

/** `rule`, a check of a number, run on the number of a value. */
export function onNumber<M, V extends number | string>(
  rule: Validator<V>,
  unwrap: (value: M) => Measured<V>,
): Validator<M> {
  return (value, context) =>
    value === null ? null : rule(unwrap(value).number, context);
}

/** The number props every code's format takes. */
export type SharedFormat = Pick<
  NumberOptions,
  "locale" | "roundingMode" | "useGrouping" | "negative" | "numberingSystem"
>;

/**
 * How the numbers of `code`, the code typed in, are written (`format`),
 * and of any other code (`formatFor`), such as a value's that the number
 * part has not adopted yet.
 */
export function useCodeFormat<O>(
  formatOf: (
    code: string | null,
    option: ChoiceOption<string, O> | null,
  ) => CodeFormat,
  optionOf: (code: string) => ChoiceOption<string, O> | null,
  code: string | null,
  {
    locale,
    roundingMode,
    useGrouping,
    negative,
    numberingSystem,
  }: SharedFormat,
): {
  readonly format: CodeFormat;
  readonly formatFor: (shown: string | null) => CodeFormat;
} {
  const codeOption = code === null ? null : optionOf(code);
  const shared: SharedFormat = {
    locale,
    roundingMode,
    useGrouping,
    negative,
    numberingSystem,
  };
  const format = useMemo(
    () =>
      withShared(formatOf(code, codeOption), {
        locale,
        roundingMode,
        useGrouping,
        negative,
        numberingSystem,
      }),
    [
      formatOf,
      code,
      codeOption,
      locale,
      roundingMode,
      useGrouping,
      negative,
      numberingSystem,
    ],
  );
  return {
    format,
    formatFor: (shown) =>
      shown === code
        ? format
        : withShared(
            formatOf(shown, shown === null ? null : optionOf(shown)),
            shared,
          ),
  };
}

function withShared(format: CodeFormat, shared: SharedFormat): CodeFormat {
  return { label: format.label, full: { ...format.full, ...shared } };
}

import {
  choiceDetails,
  maxCountRule,
  minCountRule,
  requiredChoiceRule,
  foldText,
  keyText,
  parsed,
  sameKey,
  sameKeys,
  singleChoiceDetails,
  toKeyList,
  valueKeys,
  type ChoiceDetails,
  type ChoiceOption,
  type FieldState,
  type OptionKey,
  type ParseResult,
  type PopupCloseReason,
  type SingleChoiceDetails,
  type Validator,
} from "@gridkitjs/forms-core";
import { validatorsOf } from "../useFieldInput";
import { queryOf, type ChoiceKind } from "./useChoiceField";

/** How a select's value holds its keys: one, or several. */
export interface SelectShape<K extends OptionKey, T, V, D extends object> {
  readonly multiple: boolean;
  readonly keys: (value: V | null) => readonly K[];
  readonly fromKeys: (keys: readonly K[]) => V | null;
  readonly details: (
    value: V | null,
    previous: V | null,
    optionOf: (key: K) => ChoiceOption<K, T> | null,
    query: string,
  ) => D;
  readonly equals?: ((a: V, b: V) => boolean) | undefined;
}

export function singleShape<K extends OptionKey, T>(): SelectShape<
  K,
  T,
  K,
  SingleChoiceDetails<ChoiceOption<K, T>>
> {
  return {
    multiple: false,
    keys: (value) => (value === null ? [] : [value]),
    fromKeys: (keys) => keys.at(-1) ?? null,
    details: singleChoiceDetails,
  };
}

export function multipleShape<K extends OptionKey, T>(): SelectShape<
  K,
  T,
  readonly K[],
  ChoiceDetails<ChoiceOption<K, T>>
> {
  return {
    multiple: true,
    keys: valueKeys,
    fromKeys: toKeyList,
    details: choiceDetails,
    equals: sameKeys,
  };
}

/** A validator of keys run on a select's value, whatever its shape. */
export function countRule<K extends OptionKey, T, V, D extends object>(
  rule: Validator<readonly K[]>,
  shape: SelectShape<K, T, V, D>,
): Validator<V> {
  return (value, context) => rule(toKeyList(shape.keys(value)), context);
}

/** Above this many rows, a local list draws only the rows in view. */
export const VIRTUALIZE_ABOVE = 100;

/** Closing for these leaves focus in the field, so a multiple select commits its ticks as it closes. */
export const COMMITTING_CLOSES: ReadonlySet<PopupCloseReason> = new Set([
  "escape",
  "button",
  "scroll",
  "resize",
]);

export const NO_OPTIONS: readonly never[] = [];

/** The option a key stands for, among `options`: the first that holds it. */
export function optionFinder<K extends OptionKey, T>(
  options: readonly ChoiceOption<K, T>[],
): (key: K) => ChoiceOption<K, T> | null {
  const byText = new Map<string, ChoiceOption<K, T>>();
  for (const option of options) {
    const text = keyText(option.value);
    if (!byText.has(text)) {
      byText.set(text, option);
    }
  }
  return (key) => {
    const option = byText.get(keyText(key));
    return option !== undefined && sameKey(option.value, key) ? option : null;
  };
}

/** Formats chosen labels as one text, "Red, Green and Blue", per locale. */
const listFormats = new Map<string, Intl.ListFormat>();

export function listFormat(locale: Intl.LocalesArgument): Intl.ListFormat {
  const key = locale === undefined ? "" : String(locale);
  let format = listFormats.get(key);
  if (format === undefined) {
    format = new Intl.ListFormat(locale, { type: "conjunction" });
    listFormats.set(key, format);
  }
  return format;
}

/** What a select's `ChoiceKind` is made from. */
export interface SelectKindOptions<
  K extends OptionKey,
  T,
  V,
  D extends object,
> {
  readonly shape: SelectShape<K, T, V, D>;
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  /** The search box's text is the field's own: one value. */
  readonly searchText: boolean;
  /** Free text no label matches commits as the key: `allowCustomValue`. */
  readonly customValue: boolean;
  /** Options by their folded label, for free text that names one. */
  readonly byLabel: ReadonlyMap<string, ChoiceOption<K, T>>;
  readonly locale: Intl.LocalesArgument;
  /** The typed query of a search box holding only a query. */
  readonly typedQuery: () => string;
}

/**
 * A select's `ChoiceKind`: its labels as text (a list of them with several
 * values), typed text as a search unless it is free text, its details and
 * the keys a form submits.
 */
export function selectKind<K extends OptionKey, T, V, D extends object>({
  shape,
  optionOf,
  searchText,
  customValue,
  byLabel,
  locale,
  typedQuery,
}: SelectKindOptions<K, T, V, D>): ChoiceKind<V, D> {
  const { multiple } = shape;
  return {
    defaultFormat: (value, context) => {
      const labels = shape
        .keys(value)
        .map((key) => optionOf(key)?.label ?? keyText(key));
      return multiple
        ? listFormat(context.locale).format(labels)
        : (labels[0] ?? "");
    },
    defaultParse: (text, current): ParseResult<V> => {
      if (!customValue) {
        // Only a pick changes the value: typed text is a search.
        return parsed(current);
      }
      const wanted = foldText(text.trim(), locale).text;
      if (wanted === "") {
        return parsed(null);
      }
      const exact = byLabel.get(wanted);
      // `allowCustomValue` is for string keys, as its docs say: the text
      // is the key.
      const key = exact?.value ?? (text.trim() as K);
      return parsed(shape.fromKeys([key]));
    },
    details: (current: FieldState<V>, previous: FieldState<V>) =>
      shape.details(
        current.value,
        previous.value,
        optionOf,
        searchText ? queryOf(current) : typedQuery(),
      ),
    submitted: (value) => {
      const keys = shape.keys(value).map(keyText);
      return multiple ? keys : [keys[0] ?? ""];
    },
    equals: shape.equals,
  };
}

export function isThenable<R>(value: R | Promise<R>): value is Promise<R> {
  return value instanceof Promise;
}

/** What a select validates: a value when required, the count with several, and the app's rules. */
export function selectValidators<K extends OptionKey, T, V, D extends object>({
  shape,
  needsValue,
  maxCount,
  minCount,
  validate,
}: {
  readonly shape: SelectShape<K, T, V, D>;
  readonly needsValue: boolean;
  readonly maxCount: number | undefined;
  readonly minCount: number | undefined;
  readonly validate: Validator<V> | readonly Validator<V>[] | undefined;
}): readonly Validator<V>[] {
  const { multiple } = shape;
  return [
    ...(needsValue ? [requiredChoiceRule<V>()] : []),
    ...(multiple && maxCount !== undefined
      ? [countRule(maxCountRule<K>(maxCount), shape)]
      : []),
    ...(multiple && minCount !== undefined
      ? [countRule(minCountRule<K>(minCount), shape)]
      : []),
    ...validatorsOf(validate),
  ];
}

/** The scope of a multiple select's "Select all" row, or `null` without one. */
export function selectAllScope(
  shown: boolean,
  pagedMore: boolean,
  everyKey: boolean,
): "matching" | "loaded" | "all" | null {
  if (!shown) {
    return null;
  }
  if (!pagedMore) {
    return "matching";
  }
  return everyKey ? "all" : "loaded";
}

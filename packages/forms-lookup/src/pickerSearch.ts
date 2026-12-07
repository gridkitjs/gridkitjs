import {
  foldText,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { PickerSearchField } from "./lookupPicker";

/** The search field a picker has when it defines none. */
export const DEFAULT_SEARCH_FIELD_ID = "text";

/** What a client-mode search reads a row by. */
export interface RowSearch<K extends OptionKey, R> {
  /** The picker's own fields, or `undefined` for the default one. */
  readonly fields: readonly PickerSearchField<R>[] | undefined;
  readonly toOption: (row: R) => LookupOption<K, R>;
  readonly locale: Intl.LocalesArgument;
}

/** `row[id]` as text, when it is a string, a number, a bigint or a boolean. */
function fieldText(row: unknown, id: string): string {
  if (typeof row !== "object" || row === null || !(id in row)) {
    return "";
  }
  const value: unknown = (row as Record<string, unknown>)[id];
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    typeof value === "boolean"
    ? String(value)
    : "";
}

/**
 * Whether `row` matches `text` (already folded) for the field `id`: the
 * default field reads the option's code and description, any other the
 * row's own `id`.
 */
function holds<K extends OptionKey, R>(
  row: R,
  id: string,
  text: string,
  { fields, toOption, locale }: RowSearch<K, R>,
): boolean {
  const contains = (value: string): boolean =>
    foldText(value, locale).text.includes(text);
  if (fields === undefined) {
    const option = toOption(row);
    return contains(option.label) || contains(option.description ?? "");
  }
  return contains(fieldText(row, id));
}

/**
 * The rows that match every search field with text in it: by the
 * field's own `match`, else by the folded text being in the row's value.
 * Empty fields match every row.
 */
export function searchRows<K extends OptionKey, R>(
  rows: readonly R[],
  search: Readonly<Record<string, string>>,
  rowSearch: RowSearch<K, R>,
): readonly R[] {
  const fields = rowSearch.fields ?? [
    { id: DEFAULT_SEARCH_FIELD_ID, label: "" },
  ];
  const tests = fields.flatMap((field) => {
    const text = search[field.id]?.trim() ?? "";
    if (text === "") {
      return [];
    }
    const { match } = field;
    if (match !== undefined) {
      return [(row: R) => match(row, text)];
    }
    const folded = foldText(text, rowSearch.locale).text;
    return [(row: R) => holds(row, field.id, folded, rowSearch)];
  });
  return tests.length === 0
    ? rows
    : rows.filter((row) => tests.every((test) => test(row)));
}

import {
  LookupBase,
  type LookupBaseHandle,
  type MultipleLookupBaseProps,
  type SingleLookupBaseProps,
} from "@gridkitjs/forms/renderer";
import type { OptionKey } from "@gridkitjs/forms-core";

/** The props of a `Lookup` holding one key, `null` when nothing is chosen. */
export type SingleLookupProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
> = SingleLookupBaseProps<K, R, F>;

/** The props of a `Lookup` holding several keys in the order chosen, `null` when none is. */
export type MultipleLookupProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
> = MultipleLookupBaseProps<K, R, F>;

/** The props of a `Lookup`, with one value or with `multiple` several. */
export type LookupProps<K extends OptionKey, R = unknown, F = undefined> =
  SingleLookupProps<K, R, F> | MultipleLookupProps<K, R, F>;

/** What a lookup does from code, besides what every choice input does: open and close its picker. */
export type LookupHandle<V> = LookupBaseHandle<V>;

/**
 * The reference input of business forms: the user types a record's code
 * (a customer number, an item code), which resolves on Enter, Tab or
 * leaving the field, at once from what is loaded or by asking the
 * `source`, and read-only `descriptions` beside it show the record
 * chosen. A code no record has, or several have, stays as typed with an
 * error that blocks the form's submit. As the code is typed, suggestions
 * list the records that match, in columns. Its value is the record's key
 * (`option.value`), `null` when empty; with `multiple`, the keys in the
 * order chosen, shown as chips with each record's code and description,
 * each code resolved adding one. Its events carry the records and how
 * the typed code matched. It takes every shared input prop: display mode,
 * `readOnly`, `disabled`, messages with their severity, density and the
 * events of `@gridkitjs/forms`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function Lookup<K extends OptionKey, R = unknown, F = undefined>(
  props: LookupProps<K, R, F>,
) {
  return <LookupBase {...props} />;
}

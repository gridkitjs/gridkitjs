import type { ChoiceHandle } from "@gridkitjs/forms";
import { LookupBase, type LookupBaseProps } from "@gridkitjs/forms/renderer";
import type { OptionKey } from "@gridkitjs/forms-core";

/** The props of a `Lookup` holding one key, `null` when nothing is chosen. */
export type LookupProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
> = LookupBaseProps<K, R, F>;

/** What a lookup does from code, besides what every choice input does. */
export type LookupHandle<V> = ChoiceHandle<V>;

/**
 * The reference input of business forms: the user types a record's code
 * (a customer number, an item code), which resolves on Enter, Tab or
 * leaving the field, at once from what is loaded or by asking the
 * `source`, and read-only `descriptions` beside it show the record
 * chosen. A code no record has, or several have, stays as typed with an
 * error that blocks the form's submit. As the code is typed, suggestions
 * list the records that match, in columns. Its value is the record's key
 * (`option.value`), `null` when empty, and its events carry the records
 * and how the typed code matched. It takes every shared input prop:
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

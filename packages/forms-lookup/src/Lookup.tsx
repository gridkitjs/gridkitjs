import {
  LookupBase,
  type LookupBaseHandle,
  type LookupBasePicker,
  type MultipleLookupBaseProps,
  type SingleLookupBaseProps,
} from "@gridkitjs/forms/renderer";
import type { OptionKey } from "@gridkitjs/forms-core";
import type { LookupPicker } from "./lookupPicker";
import { DropdownGrid } from "./DropdownGrid";
import { PickerGrid } from "./PickerGrid";

/** What `Lookup` adds to `LookupBase`'s props. */
interface LookupOwnProps<K extends OptionKey, R, F> {
  /**
   * The dialog F4 and the button in the box open: search fields and a
   * `DataGrid` of records, in client mode (`rows`) or server mode
   * (`load`), whose row selection gives the value. Without one, F4 opens
   * the suggestions and the box has no button.
   */
  readonly picker?: LookupPicker<K, R, F> | undefined;
  /**
   * What shows the records the typed code matches: `"list"` (default),
   * the suggestion list, or `"grid"`, a compact grid in the dropdown with
   * the picker's columns, built from each option's `data`. `"grid"`
   * needs a `picker`; without one the list shows.
   */
  readonly dropdown?: "list" | "grid" | undefined;
}

/** The props of a `Lookup` holding one key, `null` when nothing is chosen. */
export interface SingleLookupProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
>
  extends
    Omit<SingleLookupBaseProps<K, R, F>, "picker" | "renderDropdown">,
    LookupOwnProps<K, R, F> {}

/** The props of a `Lookup` holding several keys in the order chosen, `null` when none is. */
export interface MultipleLookupProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
>
  extends
    Omit<MultipleLookupBaseProps<K, R, F>, "picker" | "renderDropdown">,
    LookupOwnProps<K, R, F> {}

/** The props of a `Lookup`, with one value or with `multiple` several. */
export type LookupProps<K extends OptionKey, R = unknown, F = undefined> =
  SingleLookupProps<K, R, F> | MultipleLookupProps<K, R, F>;

/** What a lookup does from code, besides what every choice input does: open and close its picker. */
export type LookupHandle<V> = LookupBaseHandle<V>;

/** `picker` as `LookupBase` draws it: the dialog's parts, with the grid as its content. */
function basePicker<K extends OptionKey, R, F>(
  picker: LookupPicker<K, R, F> | undefined,
  debounce: number | undefined,
): LookupBasePicker<K, R, F> | undefined {
  if (picker === undefined) {
    return undefined;
  }
  return {
    title: picker.title,
    searchFields: picker.searchFields,
    renderSearch: picker.renderSearch,
    renderContent: (slot) => (
      <PickerGrid picker={picker} slot={slot} debounce={debounce} />
    ),
  };
}

/**
 * The reference input of business forms: the user types a record's code
 * (a customer number, an item code), which resolves on Enter, Tab or
 * leaving the field, at once from what is loaded or by asking the
 * `source`, and read-only `descriptions` beside it show the record
 * chosen. A code no record has, or several have, stays as typed with an
 * error that blocks the form's submit. As the code is typed, suggestions
 * list the records that match, in columns, and with a `picker`, F4 or the
 * button in the box opens a dialog to choose from a grid; with
 * `dropdown="grid"` the suggestions are a grid too. Its value is the
 * record's key (`option.value`), `null` when empty; with `multiple`, the
 * keys in the order chosen, shown as chips with each record's code and
 * description, each code resolved adding one. Its events carry the
 * records and how the typed code matched. It takes every shared input
 * prop: display mode, `readOnly`, `disabled`, messages with their
 * severity, density and the events of `@gridkitjs/forms`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function Lookup<K extends OptionKey, R = unknown, F = undefined>(
  props: LookupProps<K, R, F>,
) {
  const { dropdown = "list", ...base } = props;
  const picker = base.picker;
  return (
    <LookupBase
      {...base}
      picker={basePicker(picker, base.source?.debounce)}
      renderDropdown={
        dropdown === "grid" && picker !== undefined
          ? (slot) => <DropdownGrid picker={picker} slot={slot} />
          : undefined
      }
    />
  );
}

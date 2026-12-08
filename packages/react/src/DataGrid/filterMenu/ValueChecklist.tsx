import { useMemo, useState } from "react";
import type { FilterChecklistItem } from "@gridkitjs/core/renderer";
import { ListBox, type ChoiceOption } from "@gridkitjs/forms";

/** A checklist item as the list's option: its key, its label, its count. */
type ValueOption = ChoiceOption<string, number>;

interface ValueChecklistProps {
  /** Every item of the list, in order. */
  readonly items: readonly FilterChecklistItem[];
  readonly showCounts: boolean;
  /** The list's accessible name. */
  readonly label: string;
  /** An item asks to be checked or unchecked: Space on it, or a click. */
  readonly onToggle: (item: FilterChecklistItem) => void;
}

/** Whether `a` and `b` list the same values, labelled and counted alike. */
function listsAlike(
  a: readonly FilterChecklistItem[],
  b: readonly FilterChecklistItem[],
): boolean {
  return (
    a.length === b.length &&
    a.every((item, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        item.key === other.key &&
        item.label === other.label &&
        item.count === other.count
      );
    })
  );
}

function optionsOf(items: readonly FilterChecklistItem[]): ValueOption[] {
  return items.map((item) => ({
    value: item.key,
    label: item.label,
    data: item.count,
  }));
}

/**
 * The list's options, the same array while `items` list the same values.
 * Checking a value hands over new items, and new options would have the
 * list index, measure and fold its rows again, thousands of them.
 */
function useListedOptions(
  items: readonly FilterChecklistItem[],
): readonly ValueOption[] {
  const [listed, setListed] = useState(() => ({
    items,
    options: optionsOf(items),
  }));
  if (items !== listed.items && !listsAlike(items, listed.items)) {
    const next = { items, options: optionsOf(items) };
    setListed(next);
    return next.options;
  }
  return listed.options;
}

/**
 * A filter checklist's values: a forms `ListBox` of several values, each an
 * option checked while the filter keeps it. One tab stop; the arrow keys,
 * Home, End, PageUp, PageDown and type-ahead move through it, and Space or
 * a click checks or unchecks. Past a hundred values it draws only those in
 * view. Enter is left to the menu around it, which applies.
 *
 * The value is the keys of the checked items; each key the list adds or
 * removes is handed back as its item, so the editor toggles it as it would
 * any other way.
 */
export default function ValueChecklist({
  items,
  showCounts,
  label,
  onToggle,
}: ValueChecklistProps) {
  const options = useListedOptions(items);
  const checked = useMemo(
    () => items.filter((item) => item.checked).map((item) => item.key),
    [items],
  );

  return (
    <ListBox
      multiple
      className="gridkit-filter-menu-checklist"
      aria-label={label}
      options={options}
      value={checked.length === 0 ? null : checked}
      renderOption={(option) => (
        <>
          <span className="gridkit-filter-menu-option-label">
            {option.label}
          </span>
          {/* Spaced, so the option's name reads "Alice 3", not "Alice3". */}
          {showCounts && (
            <>
              {" "}
              <span className="gridkit-filter-menu-option-count">
                {String(option.data)}
              </span>
            </>
          )}
        </>
      )}
      onChange={(event) => {
        const byKey = new Map(items.map((item) => [item.key, item]));
        for (const option of [...event.added, ...event.removed]) {
          const item = byKey.get(option.value);
          if (item !== undefined) {
            onToggle(item);
          }
        }
      }}
    />
  );
}

import {
  addKeys,
  rangeKeys,
  toggleKey,
  type OptionRow,
  keyText,
  removeKeys,
  sameKeys,
  selectAll,
  valueKeys,
  hasKey,
  type ChangeSource,
  type ChoiceOption,
  type FieldController,
  type FormsMessages,
  type KeyList,
  type KeyLookup,
  type OptionKey,
  type OptionQuery,
} from "@gridkitjs/forms-core";
import {
  abortSignals,
  type ChoiceAnnouncer,
  type ListboxChoice,
} from "@gridkitjs/forms-dom";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type RefObject,
} from "react";
import type { Chip, ChipListHandle } from "./ChipList";
import type { SelectShape } from "./selectModel";

function withoutOne<K extends OptionKey>(
  held: readonly K[],
  key: K,
): KeyList<K> {
  return removeKeys(held, [key]);
}

/** What `useMultipleChoice` reads, on every render. */
export interface MultipleChoiceProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> {
  /** How the value holds its keys: a select's shape, or a lookup's. */
  readonly shape: Pick<SelectShape<K, T, V, D>, "keys" | "fromKeys">;
  readonly controller: FieldController<V, D, Event>;
  readonly chosenKeys: readonly K[];
  /** The most keys the value may hold, or `null`. */
  readonly limit: number | null;
  readonly strings: FormsMessages;
  /** Whether chips show: several values, and no `renderValue`. */
  readonly showChips: boolean;
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  readonly lookupOf: (key: K) => KeyLookup<ChoiceOption<K, T>>["kind"];
  readonly announcer: () => ChoiceAnnouncer | null;
  /** Whether the list shows: a removed chip then waits for it to close to commit. */
  readonly isOpen: () => boolean;
  /**
   * A change made while the list shows: a popup commits it as it closes,
   * a list always in view at once.
   */
  readonly onChanged: (nativeEvent: Event | null) => void;
  /** Every key matching the query, past the loaded pages: the source's `allKeys`. */
  readonly allKeys:
    | ((query: OptionQuery<F>, signal: AbortSignal) => Promise<readonly K[]>)
    | null;
  /** The query `allKeys` is asked for. */
  readonly query: () => OptionQuery<F>;
  /**
   * The keys left once a chip or Backspace removes `key` from `held`:
   * `key` alone by default; a tree unticks its node's subtree too.
   */
  readonly withoutKey?:
    ((held: readonly K[], key: K) => KeyList<K>) | undefined;
}

/** An option row chosen in the list, as the listbox chose it. */
export interface OptionChoice<K extends OptionKey, T> {
  readonly rows: readonly OptionRow<ChoiceOption<K, T>>[];
  readonly row: number;
  readonly option: ChoiceOption<K, T>;
  /** One, a toggle, a range from an anchor row, or all. */
  readonly picked: ListboxChoice;
  readonly disabled: boolean;
  /** The options shown, which "all" chooses. */
  readonly shown: readonly ChoiceOption<K, T>[];
  readonly pagedMore: boolean;
}

/** What `useMultipleChoice` gives the input. */
export interface MultipleChoice<K extends OptionKey, T> {
  /** The change to `next`, then `onChanged`. */
  readonly changeKeys: (
    next: KeyList<K>,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
  /** A key removed: committed at once while the list is closed. */
  readonly removeKey: (key: K, nativeEvent: Event | null) => void;
  /** "Select all" over `shown`, or over every key `allKeys` gives when `pagedMore`. */
  readonly chooseAll: (
    shown: readonly ChoiceOption<K>[],
    pagedMore: boolean,
    nativeEvent: Event | null,
  ) => void;
  /** An option row chosen: ticked or unticked, a range from the anchor added, or all shown. */
  readonly chooseOption: (
    choice: OptionChoice<K, T>,
    nativeEvent: Event,
  ) => void;
  /** An `allKeys` request is awaited. */
  readonly selectingAll: boolean;
  /** Drops an `allKeys` request still awaited. */
  readonly cancelSelectAll: () => void;
  readonly chips: readonly Chip[];
  readonly removeChip: (chip: Chip, nativeEvent: Event) => void;
  /** The combobox's keys towards the chips: ← to the last, Backspace removes it. */
  readonly chipKey: (
    key: "previous" | "remove-last",
    nativeEvent: Event,
  ) => void;
  readonly chipList: RefObject<ChipListHandle | null>;
}

/**
 * The several values of a choice input: ticking and unticking keys while
 * the list shows (`onChanged` says when they commit), removing chips
 * (committed at once while the list is closed), "select all", and the chips drawn for the
 * value. Each change announces the count chosen, or the limit reached.
 */
export function useMultipleChoice<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
>({
  shape,
  controller,
  chosenKeys,
  limit,
  strings,
  showChips,
  optionOf,
  lookupOf,
  announcer,
  isOpen,
  onChanged,
  allKeys,
  query,
  withoutKey = withoutOne,
}: MultipleChoiceProps<K, T, F, V, D>): MultipleChoice<K, T> {
  const [selectingAll, setSelectingAll] = useState(false);
  const pending = useRef<{ readonly abort: () => void } | null>(null);
  const chipList = useRef<ChipListHandle>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );

  const cancelSelectAll = (): void => {
    pending.current?.abort();
    pending.current = null;
    setSelectingAll(false);
  };

  const changeKeys = (
    next: KeyList<K>,
    source: ChangeSource,
    nativeEvent: Event | null,
  ): void => {
    const before = shape.keys(controller.getState().value);
    if (sameKeys(before, next)) {
      return;
    }
    controller.change(shape.fromKeys(valueKeys(next)), {
      source,
      nativeEvent,
      input: null,
    });
    onChanged(nativeEvent);
    const count = valueKeys(next).length;
    if (limit !== null && count >= limit && before.length < limit) {
      announcer()?.announce(strings.maxChoicesReached(limit));
    } else {
      announcer()?.selected(count);
    }
  };

  const removeKey = (key: K, nativeEvent: Event | null): void => {
    const before = shape.keys(controller.getState().value);
    const next = withoutKey(before, key);
    if (sameKeys(before, next)) {
      return;
    }
    const kept = shape.fromKeys(valueKeys(next));
    if (isOpen()) {
      controller.change(kept, { source: "remove", nativeEvent, input: null });
      onChanged(nativeEvent);
    } else {
      controller.pick(kept, "remove", "remove", nativeEvent);
    }
    announcer()?.announce(
      strings.choiceRemoved(optionOf(key)?.label ?? keyText(key)),
    );
  };

  const chooseAll = (
    shown: readonly ChoiceOption<K>[],
    pagedMore: boolean,
    nativeEvent: Event | null,
  ): void => {
    if (!pagedMore || allKeys === null) {
      changeKeys(selectAll(chosenKeys, shown, limit), "picker", nativeEvent);
      return;
    }
    pending.current?.abort();
    const { signal, abort } = abortSignals();
    pending.current = { abort };
    setSelectingAll(true);
    allKeys(query(), signal).then(
      (found) => {
        if (signal.aborted) {
          return;
        }
        pending.current = null;
        setSelectingAll(false);
        const held = shape.keys(controller.getState().value);
        const missing = found.filter((key) => !hasKey(held, key));
        if (missing.length === 0) {
          changeKeys(removeKeys(held, found), "picker", null);
        } else if (limit === null || held.length + missing.length <= limit) {
          changeKeys(addKeys(held, missing), "picker", null);
        }
      },
      () => {
        if (!signal.aborted) {
          pending.current = null;
          setSelectingAll(false);
        }
      },
    );
  };

  const chooseOption = (
    {
      rows,
      row,
      option,
      picked,
      disabled,
      shown,
      pagedMore,
    }: OptionChoice<K, T>,
    nativeEvent: Event,
  ): void => {
    switch (picked.kind) {
      case "all":
        chooseAll(shown, pagedMore, nativeEvent);
        return;
      case "range":
        changeKeys(
          addKeys(chosenKeys, rangeKeys(rows, picked.anchor, row), limit),
          "picker",
          nativeEvent,
        );
        return;
      case "one":
      case "toggle":
        if (!disabled) {
          changeKeys(
            toggleKey(chosenKeys, option.value, limit),
            "picker",
            nativeEvent,
          );
        }
    }
  };

  const chips = useMemo(
    (): readonly Chip[] =>
      !showChips
        ? []
        : chosenKeys.map((key) => {
            const status = lookupOf(key);
            const option = optionOf(key);
            return {
              id: keyText(key),
              label:
                status === "resolving"
                  ? `${strings.loading}…`
                  : (option?.label ?? keyText(key)),
              lookup: status,
              removable: option?.disabled !== true,
            };
          }),
    [showChips, chosenKeys, lookupOf, optionOf, strings],
  );

  const removeChip = (chip: Chip, nativeEvent: Event): void => {
    const key = chosenKeys.find((held) => keyText(held) === chip.id);
    if (key !== undefined) {
      removeKey(key, nativeEvent);
    }
  };

  const chipKey = (key: "previous" | "remove-last", nativeEvent: Event) => {
    if (key === "previous") {
      chipList.current?.focusLast();
      return;
    }
    const last = chips.findLast((chip) => chip.removable);
    if (last !== undefined) {
      removeChip(last, nativeEvent);
    }
  };

  return {
    changeKeys,
    removeKey,
    chooseAll,
    chooseOption,
    selectingAll,
    cancelSelectAll,
    chips,
    removeChip,
    chipKey,
    chipList,
  };
}

/**
 * Whether focus is inside a choice input, for its chips, which keep to one
 * line outside it, and the handlers that tell it, for the input's root.
 * Focus leaving from a chip blurs the field: the combobox did not see it go.
 */
export function useChipsFocus(controller: {
  readonly blur: (event: Event) => void;
}): {
  readonly focusWithin: boolean;
  readonly onFocus: () => void;
  readonly onBlur: (event: ReactFocusEvent) => void;
} {
  const [focusWithin, setFocusWithin] = useState(false);
  return {
    focusWithin,
    onFocus: () => {
      setFocusWithin(true);
    },
    onBlur: (event) => {
      const to = event.relatedTarget;
      if (to instanceof Node && event.currentTarget.contains(to)) {
        return;
      }
      setFocusWithin(false);
      if (
        event.target instanceof Element &&
        event.target.closest(".gridkit-forms-chips") !== null
      ) {
        controller.blur(event.nativeEvent);
      }
    },
  };
}

import {
  sameKey,
  type ChoiceOption,
  type KeyOf,
  type OptionKey,
} from "../choice/options";
import type { PopupOpenChange, PopupOpenReason } from "../popup";

/** The text of a picker's search fields, by field id. */
export type PickerSearch = Readonly<Record<string, string>>;

/**
 * A lookup's picker dialog: closed, or open with the keys chosen so far
 * (the value's on opening, shown selected) and the search typed. `options`
 * holds the options of the keys chosen while open, for the chosen strip
 * and the input's cache; a key the value already held may have none.
 */
export type PickerState<O extends ChoiceOption> =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly reason: PopupOpenReason;
      readonly multiple: boolean;
      readonly keys: readonly KeyOf<O>[];
      readonly options: readonly O[];
      readonly search: PickerSearch;
    };

/**
 * Why a picker closed with nothing chosen: its Cancel button or Escape
 * (`"cancel"`), the overlay it opened above closing (`"parent"`), or the
 * field turning disabled, read-only or display-only (`"disabled"`).
 */
export type PickerCancelReason = "cancel" | "parent" | "disabled";

/**
 * What can happen to a picker.
 *
 * - `open`: with the value's keys and the search to start from.
 * - `search`: one search field's text.
 * - `select`: the chosen keys become those of `options` (with one value,
 *   the first's alone).
 * - `toggle`: each of `options` chosen is no longer, each other is (with
 *   one value, the first replaces the key chosen, or clears it).
 * - `remove`: `keys` are no longer chosen (a chip of the strip removed).
 * - `choose`: what is chosen is the value, and the picker closes; with
 *   `options`, those are chosen first (a row double-clicked).
 * - `cancel`: it closes with nothing chosen.
 */
export type PickerAction<O extends ChoiceOption> =
  | {
      readonly type: "open";
      readonly reason: PopupOpenReason;
      readonly multiple: boolean;
      readonly keys: readonly KeyOf<O>[];
      readonly search: PickerSearch;
    }
  | { readonly type: "search"; readonly id: string; readonly text: string }
  | { readonly type: "select"; readonly options: readonly O[] }
  | { readonly type: "toggle"; readonly options: readonly O[] }
  | { readonly type: "remove"; readonly keys: readonly KeyOf<O>[] }
  | { readonly type: "choose"; readonly options?: readonly O[] | undefined }
  | { readonly type: "cancel"; readonly reason: PickerCancelReason };

/** The keys a picker's Choose committed, in order, with the options known for them. */
export interface PickerChoice<O extends ChoiceOption> {
  readonly keys: readonly KeyOf<O>[];
  readonly options: readonly O[];
}

/**
 * A picker after an action; what the input's `onPickerOpenChange` is
 * told (`null` when it neither opened nor closed); and what was chosen,
 * when Choose closed it.
 */
export interface PickerStep<O extends ChoiceOption> {
  readonly state: PickerState<O>;
  readonly change: PopupOpenChange | null;
  readonly chosen: PickerChoice<O> | null;
}

export const PICKER_CLOSED: PickerState<never> = { kind: "closed" };

type OpenPicker<O extends ChoiceOption> = Extract<
  PickerState<O>,
  { readonly kind: "open" }
>;

function hasKey(keys: readonly OptionKey[], key: OptionKey): boolean {
  return keys.some((held) => sameKey(held, key));
}

/** `options` without a second option of a key. */
function distinct<O extends ChoiceOption>(options: readonly O[]): O[] {
  const kept: O[] = [];
  for (const option of options) {
    if (!kept.some((other) => sameKey(other.value, option.value))) {
      kept.push(option);
    }
  }
  return kept;
}

/** `state` choosing `keys`, knowing `options` for them besides those it knew. */
function withChosen<O extends ChoiceOption>(
  state: OpenPicker<O>,
  keys: readonly KeyOf<O>[],
  options: readonly O[],
): OpenPicker<O> {
  const known = distinct([...options, ...state.options]).filter((option) =>
    hasKey(keys, option.value),
  );
  return { ...state, keys, options: known };
}

function selected<O extends ChoiceOption>(
  state: OpenPicker<O>,
  options: readonly O[],
): OpenPicker<O> {
  const chosen = state.multiple ? distinct(options) : options.slice(0, 1);
  return withChosen(
    state,
    chosen.map((option) => option.value),
    chosen,
  );
}

function toggled<O extends ChoiceOption>(
  state: OpenPicker<O>,
  options: readonly O[],
): OpenPicker<O> {
  if (!state.multiple) {
    const [first] = options;
    if (first === undefined) {
      return state;
    }
    return hasKey(state.keys, first.value)
      ? withChosen(state, [], [])
      : withChosen(state, [first.value], [first]);
  }
  let keys = state.keys;
  for (const option of distinct(options)) {
    keys = hasKey(keys, option.value)
      ? keys.filter((key) => !sameKey(key, option.value))
      : [...keys, option.value];
  }
  return withChosen(state, keys, options);
}

/** A step that neither opens nor closes the picker. */
const quiet = <O extends ChoiceOption>(
  state: PickerState<O>,
): PickerStep<O> => ({ state, change: null, chosen: null });

/**
 * A picker after `action`. Pure. Opening an open picker and every other
 * action on a closed one change nothing. With one value, Choose with no
 * key chosen changes nothing either; with several, it commits whatever
 * is chosen, none included.
 */
export function pickerReducer<O extends ChoiceOption>(
  state: PickerState<O>,
  action: PickerAction<O>,
): PickerStep<O> {
  if (action.type === "open") {
    if (state.kind === "open") {
      return quiet(state);
    }
    const keys = action.multiple ? action.keys : action.keys.slice(0, 1);
    return {
      state: {
        kind: "open",
        reason: action.reason,
        multiple: action.multiple,
        keys,
        options: [],
        search: action.search,
      },
      change: { open: true, reason: action.reason },
      chosen: null,
    };
  }
  if (state.kind === "closed") {
    return quiet(state);
  }
  switch (action.type) {
    case "search":
      return state.search[action.id] === action.text
        ? quiet(state)
        : quiet({
            ...state,
            search: { ...state.search, [action.id]: action.text },
          });
    case "select":
      return quiet(selected(state, action.options));
    case "toggle":
      return quiet(toggled(state, action.options));
    case "remove":
      return quiet(
        withChosen(
          state,
          state.keys.filter((key) => !hasKey(action.keys, key)),
          [],
        ),
      );
    case "choose": {
      const final =
        action.options === undefined ? state : selected(state, action.options);
      if (!final.multiple && final.keys.length === 0) {
        return quiet(state);
      }
      return {
        state: PICKER_CLOSED,
        change: { open: false, reason: "picker" },
        chosen: { keys: final.keys, options: final.options },
      };
    }
    case "cancel":
      return {
        state: PICKER_CLOSED,
        change: { open: false, reason: action.reason },
        chosen: null,
      };
  }
}

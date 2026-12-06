import type { ChangeSource } from "../field/events";
import { keyChanges, valueKeys, type KeyList } from "./multi";
import {
  standInOption,
  type ChoiceOption,
  type KeyOf,
  type OptionKey,
} from "./options";
import type { OptionQuery } from "./source";

/**
 * What a choice input adds to every event it fires. Each list holds full
 * options, in the order of the value it is found in; a key whose option
 * is not known yet is a stand-in `{ value, label: keyText(value) }`.
 */
export interface ChoiceDetails<O extends ChoiceOption> {
  /** The options of the value, in its order. */
  readonly options: readonly O[];
  readonly previousOptions: readonly O[];
  /** In the value now and not before, in the value's order. */
  readonly added: readonly O[];
  /** In the value before and not now, in the previous value's order. */
  readonly removed: readonly O[];
  /** Keys of the value whose options are stand-ins: still resolving, missing or unresolved. */
  readonly unknownKeys: readonly KeyOf<O>[];
  /** The search text when it happened; `""` for a list without a search box. */
  readonly query: string;
}

/** With one value, the same plus the option itself. */
export interface SingleChoiceDetails<
  O extends ChoiceOption,
> extends ChoiceDetails<O> {
  readonly option: O | null;
  readonly previousOption: O | null;
}

/**
 * What an autocomplete, whose value is its text, adds to every event it
 * fires.
 */
export interface AutocompleteDetails<O extends ChoiceOption = ChoiceOption> {
  /** The suggestion whose label the text is, `null` when it is no suggestion's. */
  readonly option: O | null;
  /** The text typed, without an inline completion after it. */
  readonly query: string;
}

/** The search text changed (`onQueryChange`). */
export interface QueryChangeEvent<N = unknown> {
  readonly query: string;
  readonly previousQuery: string;
  /**
   * `typing`, `paste`, `drop`; `clear`; `revert` when the query is dropped
   * as the popup closes; `picker` when a pick ends it; `api`.
   */
  readonly source: ChangeSource;
  readonly nativeEvent: N | null;
}

/** The highlighted option changed (`onHighlightChange`). */
export interface HighlightChangeEvent<O, N = unknown> {
  /** `null`: no option highlighted (the caret is back in the text). */
  readonly option: O | null;
  readonly previousOption: O | null;
  readonly by: "keyboard" | "pointer" | "typing" | "open";
  readonly nativeEvent: N | null;
}

/** The user asked to create an option from what they typed (`onCreate`). */
export interface CreateEvent<N = unknown> {
  /** The typed text, trimmed. */
  readonly text: string;
  readonly nativeEvent: N | null;
}

/** A source's request failed (`onLoadError`). */
export interface LoadErrorEvent<F> {
  readonly error: unknown;
  readonly query: OptionQuery<F>;
}

/** The option a key stands for: known, or a stand-in. */
type OptionFinder<K extends OptionKey, T> = (
  key: K,
) => ChoiceOption<K, T> | null;

/**
 * The details of a change between two values of a choice input with
 * several values. `optionOf` returns a key's option, or `null` when it is
 * not known (an option source controller's `lookup`, a local list).
 */
export function choiceDetails<K extends OptionKey, T>(
  value: KeyList<K>,
  previous: KeyList<K>,
  optionOf: OptionFinder<K, T>,
  query: string,
): ChoiceDetails<ChoiceOption<K, T>> {
  const known = (key: K): ChoiceOption<K, T> =>
    optionOf(key) ?? standInOption(key);
  const { added, removed } = keyChanges(previous, value);
  return {
    options: valueKeys(value).map(known),
    previousOptions: valueKeys(previous).map(known),
    added: added.map(known),
    removed: removed.map(known),
    unknownKeys: valueKeys(value).filter((key) => optionOf(key) === null),
    query,
  };
}

/** The details of a change between two values of a choice input with one value. */
export function singleChoiceDetails<K extends OptionKey, T>(
  value: K | null,
  previous: K | null,
  optionOf: OptionFinder<K, T>,
  query: string,
): SingleChoiceDetails<ChoiceOption<K, T>> {
  const details = choiceDetails(
    value === null ? null : [value],
    previous === null ? null : [previous],
    optionOf,
    query,
  );
  return {
    ...details,
    option: details.options[0] ?? null,
    previousOption: details.previousOptions[0] ?? null,
  };
}

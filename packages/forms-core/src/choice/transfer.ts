import { choiceDetails, type ChoiceDetails } from "./details";
import {
  hasKey,
  keyChanges,
  toKeyList,
  valueKeys,
  type KeyList,
} from "./multi";
import type { ChoiceOption, OptionKey } from "./options";

/**
 * What a change of a transfer list's value did: keys moved into the
 * chosen list, keys moved out of it, or the same keys in a new order.
 */
export type TransferMove = "toChosen" | "toAvailable" | "reorder";

/** What a transfer list adds to every event it fires. */
export interface TransferDetails<
  O extends ChoiceOption,
> extends ChoiceDetails<O> {
  /**
   * `"toChosen"` when the change only added keys, `"toAvailable"` when it
   * only removed some, `"reorder"` when it kept the keys in a new order;
   * `null` when keys came and went at once, or nothing changed.
   */
  readonly moved: TransferMove | null;
}

/** What a change from `previous` to `next` did to a transfer list's chosen keys. */
export function transferMove<K extends OptionKey>(
  previous: KeyList<K>,
  next: KeyList<K>,
): TransferMove | null {
  const { added, removed } = keyChanges(previous, next);
  if (added.length > 0) {
    return removed.length === 0 ? "toChosen" : null;
  }
  if (removed.length > 0) {
    return "toAvailable";
  }
  const before = valueKeys(previous);
  return valueKeys(next).some((key, index) => !Object.is(key, before[index]))
    ? "reorder"
    : null;
}

/** The details of a change between two values of a transfer list. */
export function transferDetails<K extends OptionKey, T>(
  value: KeyList<K>,
  previous: KeyList<K>,
  optionOf: (key: K) => ChoiceOption<K, T> | null,
  query: string,
): TransferDetails<ChoiceOption<K, T>> {
  return {
    ...choiceDetails(value, previous, optionOf, query),
    moved: transferMove(previous, value),
  };
}

/**
 * `keys` moved one place up or down in `value`, together: each passes the
 * neighbour that is not among them, and a key already at the end it moves
 * towards stays, with the keys behind it closing up. Returns `value`
 * itself when nothing moves.
 */
export function reorderKeys<K extends OptionKey>(
  value: KeyList<K>,
  keys: readonly K[],
  direction: "up" | "down",
): KeyList<K> {
  const next = [...valueKeys(value)];
  const step = direction === "up" ? -1 : 1;
  const indexes = next.map((_, index) => index);
  if (direction === "down") {
    indexes.reverse();
  }
  let moved = false;
  for (const index of indexes) {
    const key = next[index];
    const neighbour = next[index + step];
    if (
      key === undefined ||
      neighbour === undefined ||
      !keys.some((held) => Object.is(held, key)) ||
      keys.some((held) => Object.is(held, neighbour))
    ) {
      continue;
    }
    next[index] = neighbour;
    next[index + step] = key;
    moved = true;
  }
  return moved ? next : value;
}

/**
 * `keys` taken out of `value` and put back together, in their order in
 * `value`, before `before` (at the end for `null`, or a key `value` does
 * not hold): a drag dropped in the list. Keys `value` does not hold are
 * left out. Returns `value` itself when nothing moves.
 */
export function placeKeys<K extends OptionKey>(
  value: KeyList<K>,
  keys: readonly K[],
  before: K | null,
): KeyList<K> {
  const held = valueKeys(value);
  const moving = held.filter((key) => keys.some((k) => Object.is(k, key)));
  const staying = held.filter((key) => !hasKey(moving, key));
  if (before !== null && hasKey(moving, before)) {
    // Dropped on one of the keys being moved: they stay where they are.
    return value;
  }
  const at =
    before === null ? -1 : staying.findIndex((key) => Object.is(key, before));
  const place = at === -1 ? staying.length : at;
  const next = [...staying.slice(0, place), ...moving, ...staying.slice(place)];
  return next.every((key, index) => Object.is(key, held[index]))
    ? value
    : toKeyList(next);
}

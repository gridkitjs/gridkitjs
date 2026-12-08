import type { ChoiceOption, OptionKey, OptionRow } from "./options";

/**
 * Several chosen keys in the order they were chosen; `null` when none is,
 * never `[]`.
 */
export type KeyList<K extends OptionKey> = readonly K[] | null;

/** The keys of a value, `[]` for `null`. */
export function valueKeys<K extends OptionKey>(
  value: KeyList<K>,
): readonly K[] {
  return value ?? [];
}

/** Keys as a value: `null` for none. */
export function toKeyList<K extends OptionKey>(keys: readonly K[]): KeyList<K> {
  return keys.length === 0 ? null : keys;
}

/** Whether `value` holds `key`. */
export function hasKey<K extends OptionKey>(
  value: KeyList<K>,
  key: K,
): boolean {
  return valueKeys(value).some((held) => Object.is(held, key));
}

/** Whether two values hold the same keys in the same order: a reorder is a change. */
export function sameKeys<K extends OptionKey>(
  a: KeyList<K>,
  b: KeyList<K>,
): boolean {
  const left = valueKeys(a);
  const right = valueKeys(b);
  return (
    left.length === right.length &&
    left.every((key, index) => Object.is(key, right[index]))
  );
}

/** Whether another key may join `value` under `maxCount` (`null`: no limit). */
export function canAddKey<K extends OptionKey>(
  value: KeyList<K>,
  maxCount: number | null,
): boolean {
  return maxCount === null || valueKeys(value).length < maxCount;
}

/**
 * `value` with `keys` appended in their order, skipping keys it holds, and
 * stopping once it holds `maxCount`. A value already at or over the limit
 * gains nothing. Returns `value` itself when nothing was added.
 */
export function addKeys<K extends OptionKey>(
  value: KeyList<K>,
  keys: readonly K[],
  maxCount: number | null = null,
): KeyList<K> {
  const next = [...valueKeys(value)];
  const held = new Set(next);
  for (const key of keys) {
    if (!canAddKey(next, maxCount)) {
      break;
    }
    if (!held.has(key)) {
      next.push(key);
      held.add(key);
    }
  }
  return next.length === valueKeys(value).length ? value : next;
}

/** `value` without `keys`, the rest in order. Returns `value` itself when it held none of them. */
export function removeKeys<K extends OptionKey>(
  value: KeyList<K>,
  keys: readonly K[],
): KeyList<K> {
  const held = valueKeys(value);
  const gone = new Set(keys);
  const next = held.filter((key) => !gone.has(key));
  return next.length === held.length ? value : toKeyList(next);
}

/**
 * `key` removed when `value` holds it, else appended unless `value` holds
 * `maxCount` keys already, when `value` itself is returned.
 */
export function toggleKey<K extends OptionKey>(
  value: KeyList<K>,
  key: K,
  maxCount: number | null = null,
): KeyList<K> {
  return hasKey(value, key)
    ? removeKeys(value, [key])
    : addKeys(value, [key], maxCount);
}

/**
 * The keys of the options from row `from` to row `to`, both included, in
 * list order whichever way the range runs: what Shift with a click or an
 * arrow chooses. Headers, actions and disabled options are skipped.
 */
export function rangeKeys<O extends ChoiceOption>(
  rows: readonly OptionRow<O>[],
  from: number,
  to: number,
): readonly O["value"][] {
  const keys: O["value"][] = [];
  for (let index = Math.min(from, to); index <= Math.max(from, to); index++) {
    const row = rows[index];
    if (row?.kind === "option" && row.option.disabled !== true) {
      keys.push(row.option.value);
    }
  }
  return keys;
}

/** How much of a scope is chosen: every enabled option, none, or some. */
export type ScopeState = "all" | "none" | "some";

function enabledKeys<O extends ChoiceOption>(
  scope: readonly O[],
): readonly O["value"][] {
  return scope
    .filter((option) => option.disabled !== true)
    .map((option) => option.value);
}

/**
 * How much of `scope` (the options matching the query, the loaded ones, or
 * stand-ins for every key a source has) `value` holds, counting enabled
 * options only: the tri-state of a "Select all" row.
 */
export function scopeState<O extends ChoiceOption>(
  value: KeyList<O["value"]>,
  scope: readonly O[],
): ScopeState {
  const keys = enabledKeys(scope);
  const held = new Set(valueKeys(value));
  const chosen = keys.filter((key) => held.has(key)).length;
  if (chosen === 0) {
    return "none";
  }
  return chosen === keys.length ? "all" : "some";
}

/**
 * Whether "Select all" over `scope` stays within `maxCount`: false when
 * adding its unchosen enabled options would go past the limit.
 */
export function canSelectAll<O extends ChoiceOption>(
  value: KeyList<O["value"]>,
  scope: readonly O[],
  maxCount: number | null,
): boolean {
  if (maxCount === null) {
    return true;
  }
  const held = new Set(valueKeys(value));
  const missing = enabledKeys(scope).filter((key) => !held.has(key));
  return valueKeys(value).length + missing.length <= maxCount;
}

/**
 * A "Select all" row chosen over `scope`. With every enabled option of the
 * scope chosen, it removes them (the scope's only); otherwise it appends
 * the unchosen enabled ones in scope order, the chosen keeping their
 * place. Disabled options are never added or removed. Past `maxCount` it
 * changes nothing and returns `value`.
 */
export function selectAll<O extends ChoiceOption>(
  value: KeyList<O["value"]>,
  scope: readonly O[],
  maxCount: number | null = null,
): KeyList<O["value"]> {
  const keys = enabledKeys(scope);
  if (scopeState(value, scope) === "all") {
    return removeKeys(value, keys);
  }
  return canSelectAll(value, scope, maxCount) ? addKeys(value, keys) : value;
}

/**
 * The clear button: `value` without every key the user may remove. A
 * `locked` key (a chosen disabled option) stays.
 */
export function clearKeys<K extends OptionKey>(
  value: KeyList<K>,
  locked: (key: K) => boolean,
): KeyList<K> {
  return removeKeys(
    value,
    valueKeys(value).filter((key) => !locked(key)),
  );
}

/** What a change did to a value: each list in the order of the value it is found in. */
export interface KeyChanges<K extends OptionKey> {
  /** In `next` and not in `previous`, in `next`'s order. */
  readonly added: readonly K[];
  /** In `previous` and not in `next`, in `previous`'s order. */
  readonly removed: readonly K[];
}

/** The keys a change added and removed. */
export function keyChanges<K extends OptionKey>(
  previous: KeyList<K>,
  next: KeyList<K>,
): KeyChanges<K> {
  const before = new Set(valueKeys(previous));
  const after = new Set(valueKeys(next));
  return {
    added: valueKeys(next).filter((key) => !before.has(key)),
    removed: valueKeys(previous).filter((key) => !after.has(key)),
  };
}

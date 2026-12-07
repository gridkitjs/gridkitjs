import {
  hasKey,
  readRecent,
  recentOptions,
  rememberRecent,
  sameFilters,
  sameKey,
  writeRecent,
  type ChangeSource,
  type LookupOption,
  type OptionKey,
  type RecentStorage,
  type RecentValue,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";

/**
 * The browser's `localStorage`, reached on each call: reaching it throws
 * where storage is blocked, and on the server there is no `window`, both
 * of which `readRecent` and `writeRecent` read as no recent values.
 */
const browserStorage: RecentStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => {
    window.localStorage.setItem(key, value);
  },
};

const NO_RECENT: readonly never[] = [];

function storedRecent<K extends OptionKey>(
  recentKey: string | undefined,
): readonly RecentValue<K>[] {
  return recentKey === undefined
    ? NO_RECENT
    : readRecent<K>(browserStorage, recentKey);
}

/** What `useLookupRecent` reads, on every render. */
export interface LookupRecentProps<K extends OptionKey, R> {
  /** Where the values are kept; without one, nothing is kept or listed. */
  readonly recentKey: string | undefined;
  readonly recentCount: number;
  readonly filters: unknown;
  readonly optionOf: (key: K) => LookupOption<K, R> | null;
}

/** A lookup's recent values: what it lists, and what a commit adds. */
export interface LookupRecent<K extends OptionKey> {
  /** The recent records chosen under the current filters, at most the count, as options with no `data`. */
  readonly options: readonly LookupOption<K, never>[];
  /**
   * A commit: the keys it added to the value are remembered, when typing
   * or a pick made it.
   */
  readonly committed: (
    keys: readonly K[],
    previousKeys: readonly K[],
    source: ChangeSource,
  ) => void;
}

/**
 * A lookup's recently chosen records, kept in `localStorage` under
 * `recentKey` with forms-core's `recentValues`. Storage is the one copy:
 * it is read once per `recentKey`, and again after each write, so a
 * storage that refuses the write lists nothing new. The list draws in
 * the popup only, so the server's empty list and the browser's agree on
 * the markup.
 */
export function useLookupRecent<K extends OptionKey, R>({
  recentKey,
  recentCount,
  filters,
  optionOf,
}: LookupRecentProps<K, R>): LookupRecent<K> {
  const [held, setHeld] = useState(() => ({
    key: recentKey,
    recent: storedRecent<K>(recentKey),
  }));
  let { recent } = held;
  if (held.key !== recentKey) {
    recent = storedRecent<K>(recentKey);
    setHeld({ key: recentKey, recent });
  }
  // The filters held while equal by value, so an inline object lists the same options.
  const [shownFilters, setShownFilters] = useState(filters);
  if (!sameFilters(shownFilters, filters)) {
    setShownFilters(filters);
  }
  const options = useMemo(
    () => recentOptions(recent, shownFilters, recentCount),
    [recent, shownFilters, recentCount],
  );

  return {
    options,
    committed: (keys, previousKeys, source) => {
      if (
        recentKey === undefined ||
        (source !== "typing" && source !== "picker")
      ) {
        return;
      }
      const added = keys
        .filter((key) => !hasKey(previousKeys, key))
        .map(
          (key) =>
            optionOf(key) ??
            options.find((option) => sameKey(option.value, key)) ??
            null,
        )
        .filter((option) => option !== null);
      if (added.length === 0) {
        return;
      }
      writeRecent(
        browserStorage,
        recentKey,
        rememberRecent(recent, added, filters, recentCount),
      );
      setHeld({ key: recentKey, recent: storedRecent<K>(recentKey) });
    },
  };
}

import type { ChoiceOption, KeyOf, OptionKey } from "./options";
import type {
  AbortFactory,
  OptionCursor,
  OptionPage,
  OptionSource,
} from "./source";
import { filtersKey } from "./source";

/** What is known of a key's option now. */
export type KeyLookup<O> =
  | { readonly kind: "known"; readonly option: O }
  /** Asked of the source's `resolve`, not answered yet. */
  | { readonly kind: "resolving" }
  /** `resolve` answered without it: the option no longer exists. */
  | { readonly kind: "missing" }
  /** Not known and not asked: no `resolve`, it failed, or nothing asked yet. */
  | { readonly kind: "unresolved" };

/** Where a page is kept: its text, its filters as `filtersKey` wrote them, and its cursor. */
export interface PageKey {
  readonly text: string;
  readonly filters: string;
  readonly cursor: OptionCursor | null;
}

/** What a cache needs to ask a source for labels. */
export interface ResolveRequest<O extends ChoiceOption, F, S> {
  readonly resolve: NonNullable<OptionSource<O, F, S>["resolve"]>;
  readonly filters: F;
  readonly abort: AbortFactory<S>;
}

export interface OptionCacheOptions {
  /** How many queries' pages it keeps, least recently used out first. Default 50. */
  readonly maxQueries?: number | undefined;
  /** How long a page stays fresh, in milliseconds; a stale page is asked again. Default 300 000. */
  readonly maxAge?: number | undefined;
  /** The clock, for tests. */
  readonly now?: (() => number) | undefined;
}

/**
 * One source's pages and options, shared by every input on the source
 * that is handed it. Pages are kept by query and filters, so one filter
 * value never reads another's; options are kept by key for every label
 * an input shows. A renderer drives it through an option source
 * controller.
 */
export interface OptionCache<O extends ChoiceOption> {
  /** A fresh page, or `null`. */
  readonly readPage: (key: PageKey) => OptionPage<O> | null;
  /** Keeps a page (a first page replaces the query's others) and its options by key. */
  readonly storePage: (key: PageKey, page: OptionPage<O>) => void;
  /** Options known without a request: an input's `options` and `valueOptions`, a created option. Silent. */
  readonly addOptions: (options: readonly O[]) => void;
  readonly lookup: (key: KeyOf<O>) => KeyLookup<O>;
  /**
   * Asks for the options of `keys` not known, missing or already asked.
   * Keys asked in one microtask, by any input, go into one `resolve`
   * call per filters value. Its signal is never aborted: other inputs
   * may wait on the same call.
   */
  readonly resolve: <F, S>(
    keys: readonly KeyOf<O>[],
    request: ResolveRequest<O, F, S>,
  ) => void;
  /** Forgets every page and every missing key; options by key stay. */
  readonly invalidate: () => void;
  /** Called when an answer makes a key's lookup change. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Grows each time listeners are called. */
  readonly getVersion: () => number;
}

interface QueryEntry<O> {
  readonly at: number;
  readonly pages: Map<string, OptionPage<O>>;
}

interface Batch<O extends ChoiceOption> {
  readonly keys: KeyOf<O>[];
  // Each batch calls the first request's `resolve`: one cache serves one
  // source, so every input on it hands the same function.
  readonly request: ResolveRequest<O, unknown, unknown>;
}

/**
 * A cache for one source. One per input by default; share one across
 * every input on a source (created once, at module level) so a form with
 * ten fields on it calls `resolve` once.
 */
export function createOptionCache<O extends ChoiceOption>(
  options: OptionCacheOptions = {},
): OptionCache<O> {
  const maxQueries = options.maxQueries ?? 50;
  const maxAge = options.maxAge ?? 300_000;
  const now = options.now ?? Date.now;
  const queries = new Map<string, QueryEntry<O>>();
  const byKey = new Map<OptionKey, O>();
  const resolving = new Set<OptionKey>();
  const missing = new Set<OptionKey>();
  const pending = new Map<string, Batch<O>>();
  const listeners = new Set<() => void>();
  let version = 0;

  const notify = (): void => {
    version += 1;
    for (const listener of [...listeners]) {
      listener();
    }
  };

  const queryKey = (key: PageKey): string =>
    JSON.stringify([key.filters, key.text]);

  /** Adds options by key; true when one was not known before. */
  const learn = (found: readonly O[]): boolean => {
    let learned = false;
    for (const option of found) {
      learned ||= !byKey.has(option.value);
      byKey.set(option.value, option);
    }
    return learned;
  };

  const flush = (): void => {
    const batches = [...pending.values()];
    pending.clear();
    for (const { keys, request } of batches) {
      const { signal } = request.abort();
      Promise.resolve()
        .then(() => request.resolve(keys, { filters: request.filters, signal }))
        .then(
          (found) => {
            learn(found);
            for (const key of keys) {
              resolving.delete(key);
              if (!byKey.has(key)) {
                missing.add(key);
              }
            }
            notify();
          },
          () => {
            for (const key of keys) {
              resolving.delete(key);
            }
            notify();
          },
        );
    }
  };

  return {
    readPage: (key) => {
      const id = queryKey(key);
      const entry = queries.get(id);
      if (entry === undefined) {
        return null;
      }
      if (now() - entry.at > maxAge) {
        queries.delete(id);
        return null;
      }
      queries.delete(id);
      queries.set(id, entry);
      return entry.pages.get(JSON.stringify(key.cursor)) ?? null;
    },
    storePage: (key, page) => {
      const id = queryKey(key);
      const existing = queries.get(id);
      const entry =
        key.cursor === null || existing === undefined
          ? { at: now(), pages: new Map<string, OptionPage<O>>() }
          : existing;
      entry.pages.set(JSON.stringify(key.cursor), page);
      queries.delete(id);
      queries.set(id, entry);
      for (const oldest of queries.keys()) {
        if (queries.size <= maxQueries) {
          break;
        }
        queries.delete(oldest);
      }
      if (learn(page.options)) {
        notify();
      }
    },
    addOptions: (found) => {
      learn(found);
    },
    lookup: (key) => {
      const option = byKey.get(key);
      if (option !== undefined) {
        return { kind: "known", option };
      }
      if (resolving.has(key)) {
        return { kind: "resolving" };
      }
      return missing.has(key) ? { kind: "missing" } : { kind: "unresolved" };
    },
    resolve: (keys, request) => {
      const asked = [...new Set(keys)].filter(
        (key) => !byKey.has(key) && !resolving.has(key) && !missing.has(key),
      );
      if (asked.length === 0) {
        return;
      }
      const id = filtersKey(request.filters);
      const batch = pending.get(id);
      if (batch === undefined) {
        if (pending.size === 0) {
          void Promise.resolve().then(flush);
        }
        pending.set(id, {
          keys: asked,
          request: request as ResolveRequest<O, unknown, unknown>,
        });
      } else {
        batch.keys.push(...asked.filter((key) => !batch.keys.includes(key)));
      }
      for (const key of asked) {
        resolving.add(key);
      }
    },
    invalidate: () => {
      queries.clear();
      missing.clear();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getVersion: () => version,
  };
}

import type { Schedule } from "../schedule";
import {
  createOptionCache,
  type KeyLookup,
  type OptionCache,
  type PageKey,
} from "./optionCache";
import type { ChoiceOption, KeyOf } from "./options";
import {
  appendPage,
  DEFAULT_SOURCE_DEBOUNCE,
  DEFAULT_SOURCE_PAGE_SIZE,
  filtersKey,
  sameFilters,
  SOURCE_IDLE,
  sourceReducer,
  toOptionPage,
  type AbortFactory,
  type LoadedOptions,
  type OptionCursor,
  type OptionPage,
  type OptionQuery,
  type OptionSource,
  type SourceAction,
  type SourceState,
} from "./source";

/** What drives an option source controller; a renderer passes the latest on every update. */
export interface OptionSourceOptions<O extends ChoiceOption, F, S> {
  /** A new object is not a reset: the latest functions serve the next request. */
  readonly source: OptionSource<O, F, S>;
  readonly filters: F;
  readonly abort: AbortFactory<S>;
  /** The debounce's timer. */
  readonly schedule: Schedule;
  /** One per controller by default; share one per source with `createOptionCache`. */
  readonly cache?: OptionCache<O> | undefined;
  /** The input's matcher, used when the source's `filtering` is `"local"`. */
  readonly match: (option: O, text: string) => boolean;
  /** A request failed (the input's `onLoadError`). */
  readonly onError?:
    ((error: unknown, query: OptionQuery<F>) => void) | undefined;
}

/**
 * One input's queries to a source: what the list shows, the debounce,
 * the request in flight and its signal, paging, and labels through the
 * cache. Listeners hear every change of the state and every label that
 * arrives (the cache's version grows then).
 */
export interface OptionSourceController<O extends ChoiceOption, F, S> {
  readonly getState: () => SourceState<O, F>;
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Silent. Filters that differ by value drop the query and what it
   * showed; if a list shows, the same text is asked again at once.
   */
  readonly setOptions: (options: OptionSourceOptions<O, F, S>) => void;
  /** Typing: the query is `text` now, asked after the debounce unless a fresh cached page answers at once. */
  readonly query: (text: string) => void;
  /** Opening, Enter, a retry: asked now, or answered at once from a fresh cached page. */
  readonly queryNow: (text: string) => void;
  /** The next page, when the loaded result has `next`. */
  readonly loadMore: () => void;
  /** Asks the failed request again. */
  readonly retry: () => void;
  /** Forgets the cache's pages and, if a list shows, asks again. */
  readonly invalidate: () => void;
  /** The list closed: aborts what is in flight, cancels the debounce and drops the query. */
  readonly close: () => void;
  /** Labels for `keys`, through the cache's batched `resolve`. */
  readonly resolve: (keys: readonly KeyOf<O>[]) => void;
  /** What is known of a key now. */
  readonly lookup: (key: KeyOf<O>) => KeyLookup<O>;
  readonly getCache: () => OptionCache<O>;
  /**
   * Aborts what is in flight, cancels the debounce and ignores every
   * later answer. Silent, and the controller stays usable, so a second
   * mount can use it again.
   */
  readonly destroy: () => void;
}

/**
 * The controller between a choice input and its source. Each request
 * gets its own signal and number: a newer query aborts the older one at
 * once, and an older answer that arrives anyway is ignored.
 */
export function createOptionSourceController<O extends ChoiceOption, F, S>(
  initial: OptionSourceOptions<O, F, S>,
): OptionSourceController<O, F, S> {
  let options = initial;
  const ownCache = createOptionCache<O>();
  let state: SourceState<O, F> = SOURCE_IDLE;
  let lastRequest = 0;
  let inFlight: {
    readonly request: number;
    readonly abort: () => void;
  } | null = null;
  let cancelWait: (() => void) | null = null;
  const listeners = new Set<() => void>();
  let cacheSubscription: (() => void) | null = null;

  const cache = (): OptionCache<O> => options.cache ?? ownCache;

  const emit = (): void => {
    for (const listener of [...listeners]) {
      listener();
    }
  };

  const apply = (action: SourceAction<O, F>): void => {
    state = sourceReducer(state, action);
  };

  /** Runs `change`, then tells the listeners if the state moved. */
  const transition = (change: () => void): void => {
    const before = state;
    change();
    if (state !== before) {
      emit();
    }
  };

  const release = (): void => {
    cancelWait?.();
    cancelWait = null;
    inFlight?.abort();
    inFlight = null;
  };

  const isLocal = (): boolean => options.source.filtering === "local";

  const tooShort = (text: string): boolean =>
    text.trim().length < (options.source.minQueryLength ?? 0);

  const queryOf = (text: string): OptionQuery<F> => ({
    text,
    filters: options.filters,
  });

  // A local source answers once per filters value with its whole list.
  const pageKey = (
    query: OptionQuery<F>,
    cursor: OptionCursor | null,
  ): PageKey => ({
    text: isLocal() ? "" : query.text,
    filters: filtersKey(query.filters),
    cursor,
  });

  const matches = (option: O, text: string): boolean =>
    text.trim() === "" || options.match(option, text);

  /** What a page shows: after the result it follows, or, from a local source, the whole list matched. */
  const shownResult = (
    query: OptionQuery<F>,
    page: OptionPage<O>,
    more: LoadedOptions<O> | null,
  ): LoadedOptions<O> => {
    if (!isLocal()) {
      return appendPage(more, page);
    }
    const kept = page.options.filter((option) => matches(option, query.text));
    return { options: kept, next: null, total: kept.length };
  };

  /** Asks for a page, or shows a fresh cached one; `more` is the result it follows. */
  const fetch = (
    query: OptionQuery<F>,
    cursor: OptionCursor | null,
    more: LoadedOptions<O> | null,
  ): void => {
    const key = pageKey(query, cursor);
    const cached = cache().readPage(key);
    if (cached !== null) {
      apply({ type: "show", query, result: shownResult(query, cached, more) });
      return;
    }
    lastRequest += 1;
    const request = lastRequest;
    const { signal, abort } = options.abort();
    inFlight = { request, abort };
    apply({ type: "start", query, request, more: more !== null });
    const { source } = options;
    Promise.resolve()
      .then(() =>
        source.search({
          text: key.text,
          filters: query.filters,
          cursor,
          pageSize: source.pageSize ?? DEFAULT_SOURCE_PAGE_SIZE,
          signal,
        }),
      )
      .then(
        (answer) => {
          if (inFlight?.request !== request) {
            return;
          }
          inFlight = null;
          const page = toOptionPage(answer);
          cache().storePage(key, page);
          transition(() => {
            if (isLocal()) {
              apply({
                type: "show",
                query,
                result: shownResult(query, page, null),
              });
            } else {
              apply({ type: "page", request, page });
            }
          });
        },
        (error: unknown) => {
          if (inFlight?.request !== request) {
            return;
          }
          inFlight = null;
          transition(() => {
            apply({ type: "fail", request, error });
          });
          options.onError?.(error, query);
        },
      );
  };

  const ask = (text: string): void => {
    release();
    if (tooShort(text)) {
      apply({ type: "reset" });
    } else {
      fetch(queryOf(text), null, null);
    }
  };

  const subscribeCache = (): void => {
    cacheSubscription = cache().subscribe(emit);
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      if (cacheSubscription === null) {
        subscribeCache();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          cacheSubscription?.();
          cacheSubscription = null;
        }
      };
    },
    setOptions: (next) => {
      const previous = options;
      options = next;
      if (
        (previous.cache ?? ownCache) !== cache() &&
        cacheSubscription !== null
      ) {
        cacheSubscription();
        subscribeCache();
      }
      if (sameFilters(previous.filters, next.filters)) {
        return;
      }
      const shown = state.kind === "idle" ? null : state.query.text;
      release();
      apply({ type: "reset" });
      if (shown !== null) {
        ask(shown);
      }
    },
    query: (text) => {
      transition(() => {
        release();
        const query = queryOf(text);
        const delay = options.source.debounce ?? DEFAULT_SOURCE_DEBOUNCE;
        if (
          tooShort(text) ||
          isLocal() ||
          delay <= 0 ||
          cache().readPage(pageKey(query, null)) !== null
        ) {
          ask(text);
          return;
        }
        apply({ type: "wait", query });
        cancelWait = options.schedule(() => {
          cancelWait = null;
          transition(() => {
            fetch(query, null, null);
          });
        }, delay);
      });
    },
    queryNow: (text) => {
      transition(() => {
        ask(text);
      });
    },
    loadMore: () => {
      if (state.kind !== "loaded" || state.result.next === null || isLocal()) {
        return;
      }
      const { query, result } = state;
      transition(() => {
        fetch(query, result.next, result);
      });
    },
    retry: () => {
      if (state.kind !== "failed") {
        return;
      }
      const { query, more, shown } = state;
      transition(() => {
        release();
        if (more && shown !== null && shown.next !== null) {
          fetch(query, shown.next, shown);
        } else {
          fetch(query, null, null);
        }
      });
    },
    invalidate: () => {
      cache().invalidate();
      if (state.kind !== "idle") {
        const { text } = state.query;
        transition(() => {
          ask(text);
        });
      }
    },
    close: () => {
      transition(() => {
        release();
        apply({ type: "reset" });
      });
    },
    resolve: (keys) => {
      const { resolve } = options.source;
      if (resolve !== undefined) {
        cache().resolve(keys, {
          resolve,
          filters: options.filters,
          abort: options.abort,
        });
      }
    },
    lookup: (key) => cache().lookup(key),
    getCache: cache,
    destroy: () => {
      release();
      apply({ type: "reset" });
    },
  };
}

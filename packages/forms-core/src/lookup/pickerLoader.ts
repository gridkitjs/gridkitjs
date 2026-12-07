import { DEFAULT_SOURCE_DEBOUNCE, type AbortFactory } from "../choice/source";
import type { Schedule } from "../schedule";

/** One page of a picker's rows, as its server answered a query. */
export interface PickerPage<R> {
  readonly rows: readonly R[];
  /** How many rows match the query in all, over every page. */
  readonly total: number;
}

/**
 * A picker's server rows: idle, waiting for typing to pause, loading a
 * request (numbered, so an older answer is ignored), loaded, or failed.
 * `query` is the app's query, whatever its shape; `page` is the last
 * page answered, which shows while a newer query waits or loads, and
 * after it fails.
 */
export type PickerLoad<Q, R> =
  | { readonly kind: "idle" }
  | {
      readonly kind: "waiting";
      readonly query: Q;
      readonly page: PickerPage<R> | null;
    }
  | {
      readonly kind: "loading";
      readonly query: Q;
      readonly request: number;
      readonly page: PickerPage<R> | null;
    }
  | {
      readonly kind: "loaded";
      readonly query: Q;
      readonly page: PickerPage<R>;
    }
  | {
      readonly kind: "failed";
      readonly query: Q;
      readonly error: unknown;
      readonly page: PickerPage<R> | null;
    };

/**
 * What can happen to a picker's rows.
 *
 * - `wait`: a query waits for typing to pause.
 * - `start`: a query is asked, as request `request`.
 * - `answer`, `fail`: the server answered request `request`.
 * - `reset`: the picker closed.
 */
export type PickerLoadAction<Q, R> =
  | { readonly type: "wait"; readonly query: Q }
  | { readonly type: "start"; readonly query: Q; readonly request: number }
  | {
      readonly type: "answer";
      readonly request: number;
      readonly page: PickerPage<R>;
    }
  | { readonly type: "fail"; readonly request: number; readonly error: unknown }
  | { readonly type: "reset" };

export const PICKER_LOAD_IDLE: PickerLoad<never, never> = { kind: "idle" };

/** The page `state` shows, if any. */
function shownPage<Q, R>(state: PickerLoad<Q, R>): PickerPage<R> | null {
  return state.kind === "idle" ? null : state.page;
}

/**
 * A picker's rows after `action`. Pure. An `answer` or `fail` whose
 * `request` is not the one loading is ignored, so a superseded answer
 * never replaces a newer one, even from a server that ignores its signal.
 */
export function pickerLoadReducer<Q, R>(
  state: PickerLoad<Q, R>,
  action: PickerLoadAction<Q, R>,
): PickerLoad<Q, R> {
  switch (action.type) {
    case "wait":
      return { kind: "waiting", query: action.query, page: shownPage(state) };
    case "start":
      return {
        kind: "loading",
        query: action.query,
        request: action.request,
        page: shownPage(state),
      };
    case "answer":
      return state.kind === "loading" && state.request === action.request
        ? { kind: "loaded", query: state.query, page: action.page }
        : state;
    case "fail":
      return state.kind === "loading" && state.request === action.request
        ? {
            kind: "failed",
            query: state.query,
            error: action.error,
            page: state.page,
          }
        : state;
    case "reset":
      return state.kind === "idle" ? state : PICKER_LOAD_IDLE;
  }
}

/** A server's answer as a page: a bare array is every row there is. */
export function toPickerPage<R>(
  answer: PickerPage<R> | readonly R[],
): PickerPage<R> {
  return "rows" in answer ? answer : { rows: answer, total: answer.length };
}

/** What drives a picker loader; a renderer passes the latest on every update. */
export interface PickerLoaderOptions<Q, R, S> {
  /**
   * One page for `query`. A new function is not a reset: the latest
   * serves the next request.
   */
  readonly load: (query: Q, signal: S) => Promise<PickerPage<R> | readonly R[]>;
  readonly abort: AbortFactory<S>;
  /** The debounce's timer. */
  readonly schedule: Schedule;
  /** Milliseconds typing must pause before `query` asks. Default 250. */
  readonly debounce?: number | undefined;
  /** A request failed. */
  readonly onError?: ((error: unknown, query: Q) => void) | undefined;
}

/**
 * One picker's queries to its server. Listeners hear every change of
 * the state but those `setOptions` and `destroy` make.
 */
export interface PickerLoader<Q, R, S> {
  readonly getState: () => PickerLoad<Q, R>;
  readonly subscribe: (listener: () => void) => () => void;
  /** Silent. */
  readonly setOptions: (options: PickerLoaderOptions<Q, R, S>) => void;
  /** Typing in a search field: `query` is asked once typing pauses for the debounce. */
  readonly query: (query: Q) => void;
  /** Opening, Enter in a search field, a sort or a page: `query` is asked now. */
  readonly queryNow: (query: Q) => void;
  /** Asks the failed query again. */
  readonly retry: () => void;
  /** The picker closed: aborts what is in flight, cancels the debounce and goes idle. */
  readonly close: () => void;
  /**
   * Aborts what is in flight, cancels the debounce and ignores every
   * later answer. Silent, and the loader stays usable, so a second mount
   * can use it again.
   */
  readonly destroy: () => void;
}

/**
 * The loader between a picker's query (its search, sort, page and the
 * app's filters) and the server. Each request gets its own signal and
 * number: a newer query aborts the older one at once, and an older
 * answer that arrives anyway is ignored.
 */
export function createPickerLoader<Q, R, S>(
  initial: PickerLoaderOptions<Q, R, S>,
): PickerLoader<Q, R, S> {
  let options = initial;
  let state: PickerLoad<Q, R> = PICKER_LOAD_IDLE;
  let lastRequest = 0;
  let inFlight: {
    readonly request: number;
    readonly abort: () => void;
  } | null = null;
  let cancelWait: (() => void) | null = null;
  const listeners = new Set<() => void>();

  const transition = (action: PickerLoadAction<Q, R>): void => {
    const before = state;
    state = pickerLoadReducer(state, action);
    if (state !== before) {
      for (const listener of [...listeners]) {
        listener();
      }
    }
  };

  const release = (): void => {
    cancelWait?.();
    cancelWait = null;
    inFlight?.abort();
    inFlight = null;
  };

  const ask = (query: Q): void => {
    release();
    lastRequest += 1;
    const request = lastRequest;
    const { signal, abort } = options.abort();
    inFlight = { request, abort };
    transition({ type: "start", query, request });
    const { load } = options;
    // Asked at once, with a load that throws read as one that rejects.
    new Promise<PickerPage<R> | readonly R[]>((resolve) => {
      resolve(load(query, signal));
    }).then(
      (answer) => {
        if (inFlight?.request !== request) {
          return;
        }
        inFlight = null;
        transition({ type: "answer", request, page: toPickerPage(answer) });
      },
      (error: unknown) => {
        if (inFlight?.request !== request) {
          return;
        }
        inFlight = null;
        transition({ type: "fail", request, error });
        options.onError?.(error, query);
      },
    );
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setOptions: (next) => {
      options = next;
    },
    query: (query) => {
      const delay = options.debounce ?? DEFAULT_SOURCE_DEBOUNCE;
      if (delay <= 0) {
        ask(query);
        return;
      }
      release();
      transition({ type: "wait", query });
      cancelWait = options.schedule(() => {
        cancelWait = null;
        ask(query);
      }, delay);
    },
    queryNow: ask,
    retry: () => {
      if (state.kind === "failed") {
        ask(state.query);
      }
    },
    close: () => {
      release();
      transition({ type: "reset" });
    },
    destroy: () => {
      release();
      state = pickerLoadReducer(state, { type: "reset" });
    },
  };
}

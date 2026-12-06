import type { ChoiceOption, KeyOf, TreeOption } from "./options";

/** Where the next page starts, as the source wrote it. */
export type OptionCursor = string | number;

/** What a query asks for, apart from its page. */
export interface OptionQuery<F> {
  /** The search text as typed; `""` when the list opens. */
  readonly text: string;
  /** The app's dependent filter values (a city list's country), compared by value. */
  readonly filters: F;
}

/** One request a source answers. `S` is the signal type: `AbortSignal` in a browser. */
export interface OptionSearch<F, S> extends OptionQuery<F> {
  /** `null` for the first page, else the previous page's `next`. */
  readonly cursor: OptionCursor | null;
  readonly pageSize: number;
  /** Aborted as soon as this request is superseded or the input goes away. */
  readonly signal: S;
}

/** One page of a query's options. */
export interface OptionPage<O> {
  readonly options: readonly O[];
  /** Passed back as `cursor` for more; absent or `null` on the last page. */
  readonly next?: OptionCursor | null | undefined;
  /** How many options match in all, when the server knows. */
  readonly total?: number | undefined;
}

/**
 * Where a choice input's options come from when they are not a local
 * list: a server, usually. The input never fetches by itself; it calls
 * these and shows their states. `F` is the dependent filters' type and
 * `S` the signal type.
 */
export interface OptionSource<
  O extends ChoiceOption,
  F = undefined,
  S = unknown,
> {
  /** One page for a query. A bare array is a single, last page. */
  readonly search: (
    request: OptionSearch<F, S>,
  ) => Promise<OptionPage<O> | readonly O[]>;
  /**
   * The options of keys not loaded: the labels of a value the form opened
   * with. A key missing from the answer no longer exists.
   */
  readonly resolve?:
    | ((
        keys: readonly KeyOf<O>[],
        context: { readonly filters: F; readonly signal: S },
      ) => Promise<readonly O[]>)
    | undefined;
  /** Every key matching a query, for "select all" past the loaded pages. */
  readonly allKeys?:
    | ((query: OptionQuery<F>, signal: S) => Promise<readonly KeyOf<O>[]>)
    | undefined;
  /**
   * `"source"` (the default): `search` filters by `text` itself.
   * `"local"`: it returns the whole list once per filters value, and the
   * input matches locally.
   */
  readonly filtering?: "source" | "local" | undefined;
  /** Milliseconds typing must pause before `search`. Default 250. */
  readonly debounce?: number | undefined;
  /** Default 50. */
  readonly pageSize?: number | undefined;
  /** The shortest text that searches; shorter asks nothing. Default 0. */
  readonly minQueryLength?: number | undefined;
}

/** A tree's source: a source that also loads a node's children. */
export interface TreeSource<
  O extends TreeOption,
  F = undefined,
  S = unknown,
> extends OptionSource<O, F, S> {
  readonly children: (
    parent: KeyOf<O>,
    context: {
      readonly filters: F;
      readonly signal: S;
      readonly cursor: OptionCursor | null;
    },
  ) => Promise<OptionPage<O> | readonly O[]>;
}

/**
 * A fresh signal and the means to abort it. forms-core has no
 * `AbortSignal`, so whoever drives a source hands it one of these:
 * forms-dom's `abortSignals` makes `AbortController`s.
 */
export type AbortFactory<S> = () => {
  readonly signal: S;
  readonly abort: () => void;
};

export const DEFAULT_SOURCE_DEBOUNCE = 250;
export const DEFAULT_SOURCE_PAGE_SIZE = 50;

/** A source's answer as a page. */
export function toOptionPage<O>(
  answer: OptionPage<O> | readonly O[],
): OptionPage<O> {
  return "options" in answer ? answer : { options: answer };
}

function canonical(value: unknown): string {
  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "number":
    case "boolean":
    case "undefined":
      return String(value);
    case "bigint":
      return `${String(value)}n`;
    case "symbol":
    case "function":
      return `<${typeof value}>`;
    case "object":
      if (value === null) {
        return "null";
      }
      if (value instanceof Date) {
        return `Date(${String(value.getTime())})`;
      }
      if (Array.isArray(value)) {
        return `[${value.map(canonical).join(",")}]`;
      }
      return `{${Object.entries(value)
        .filter(([, member]) => member !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, member]) => `${JSON.stringify(key)}:${canonical(member)}`)
        .join(",")}}`;
  }
}

/**
 * Filter values as text, the same for the same values: object keys in any
 * order, members holding `undefined` left out, `bigint` and `Date` by
 * value. Filters are plain data; a function or symbol counts only as one.
 */
export function filtersKey(filters: unknown): string {
  return canonical(filters);
}

/** Whether two filter values are the same by value, so an inline `{ country }` object is fine. */
export function sameFilters(a: unknown, b: unknown): boolean {
  return filtersKey(a) === filtersKey(b);
}

/** What a list shows from a query: every page so far, in order. */
export interface LoadedOptions<O> {
  readonly options: readonly O[];
  readonly next: OptionCursor | null;
  readonly total: number | null;
}

/** `page` after the pages in `shown`, or alone when `shown` is `null`. */
export function appendPage<O>(
  shown: LoadedOptions<O> | null,
  page: OptionPage<O>,
): LoadedOptions<O> {
  return {
    options:
      shown === null ? page.options : [...shown.options, ...page.options],
    next: page.next ?? null,
    total: page.total ?? shown?.total ?? null,
  };
}

/**
 * A query's lifecycle. `shown` is what the list keeps showing meanwhile,
 * drawn dimmed: the last result for the same filters, never another
 * filter's. `request` numbers a request, so an answer to an earlier one
 * is ignored; `more` marks a next page rather than a new query.
 */
export type SourceState<O, F> =
  | { readonly kind: "idle" }
  | {
      readonly kind: "waiting";
      readonly query: OptionQuery<F>;
      readonly shown: LoadedOptions<O> | null;
    }
  | {
      readonly kind: "loading";
      readonly query: OptionQuery<F>;
      readonly request: number;
      readonly shown: LoadedOptions<O> | null;
      readonly more: boolean;
    }
  | {
      readonly kind: "loaded";
      readonly query: OptionQuery<F>;
      readonly result: LoadedOptions<O>;
    }
  | {
      readonly kind: "failed";
      readonly query: OptionQuery<F>;
      readonly request: number;
      readonly error: unknown;
      readonly shown: LoadedOptions<O> | null;
      readonly more: boolean;
    };

/** What can happen to a query. */
export type SourceAction<O, F> =
  /** Typing: the query waits for the debounce. */
  | { readonly type: "wait"; readonly query: OptionQuery<F> }
  /** A request starts: a new query, or its next page with `more`. */
  | {
      readonly type: "start";
      readonly query: OptionQuery<F>;
      readonly request: number;
      readonly more: boolean;
    }
  | {
      readonly type: "page";
      readonly request: number;
      readonly page: OptionPage<O>;
    }
  | { readonly type: "fail"; readonly request: number; readonly error: unknown }
  /** A result known without a request: a cached page, or a local list matched. */
  | {
      readonly type: "show";
      readonly query: OptionQuery<F>;
      readonly result: LoadedOptions<O>;
    }
  /** The query is dropped, and what it showed with it: the filters changed or the list closed. */
  | { readonly type: "reset" };

export const SOURCE_IDLE: SourceState<never, never> = { kind: "idle" };

function shownOf<O, F>(state: SourceState<O, F>): LoadedOptions<O> | null {
  switch (state.kind) {
    case "idle":
      return null;
    case "loaded":
      return state.result;
    case "waiting":
    case "loading":
    case "failed":
      return state.shown;
  }
}

/**
 * A query's state after `action`. Pure. A `page` or `fail` whose `request`
 * is not the one loading is ignored, so a superseded answer never replaces
 * a newer one, even from a source that ignores its signal.
 */
export function sourceReducer<O, F>(
  state: SourceState<O, F>,
  action: SourceAction<O, F>,
): SourceState<O, F> {
  switch (action.type) {
    case "wait":
      return { kind: "waiting", query: action.query, shown: shownOf(state) };
    case "start":
      return {
        kind: "loading",
        query: action.query,
        request: action.request,
        shown: shownOf(state),
        more: action.more,
      };
    case "page":
      if (state.kind !== "loading" || state.request !== action.request) {
        return state;
      }
      return {
        kind: "loaded",
        query: state.query,
        result: appendPage(state.more ? state.shown : null, action.page),
      };
    case "fail":
      if (state.kind !== "loading" || state.request !== action.request) {
        return state;
      }
      return {
        kind: "failed",
        query: state.query,
        request: state.request,
        error: action.error,
        shown: state.shown,
        more: state.more,
      };
    case "show":
      return { kind: "loaded", query: action.query, result: action.result };
    case "reset":
      return state.kind === "idle" ? state : SOURCE_IDLE;
  }
}

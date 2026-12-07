import { createOptionIndex } from "../choice/match";
import type { OptionCache } from "../choice/optionCache";
import type { ChoiceOption } from "../choice/options";
import {
  DEFAULT_SOURCE_PAGE_SIZE,
  filtersKey,
  sameFilters,
  toOptionPage,
  type AbortFactory,
  type OptionQuery,
} from "../choice/source";
import { codeKey, matchCodeIn } from "./codeMatch";
import type { CodeMatch, CodeResolution, LookupSource } from "./types";

/**
 * What can happen to a lookup's code.
 *
 * - `decide`: answered without the source.
 * - `start`: the source is asked, as request `request`.
 * - `answer`, `fail`: the source answered request `request`.
 * - `reset`: the text was edited, reverted, picked over or cleared, the
 *   filters changed, or the lookup went away.
 */
export type CodeResolutionAction<O> =
  | {
      readonly type: "decide";
      readonly code: string;
      readonly match: CodeMatch<O>;
    }
  | { readonly type: "start"; readonly code: string; readonly request: number }
  | {
      readonly type: "answer";
      readonly request: number;
      readonly match: CodeMatch<O>;
    }
  | { readonly type: "fail"; readonly request: number; readonly error: unknown }
  | { readonly type: "reset" };

export const CODE_IDLE: CodeResolution<never> = { kind: "idle" };

/**
 * A lookup's code after `action`. Pure. An `answer` or `fail` whose
 * `request` is not the one resolving is ignored, so a superseded answer
 * never replaces a newer one, even from a source that ignores its signal.
 */
export function codeResolutionReducer<O>(
  state: CodeResolution<O>,
  action: CodeResolutionAction<O>,
): CodeResolution<O> {
  switch (action.type) {
    case "decide":
      return { kind: "resolved", code: action.code, match: action.match };
    case "start":
      return { kind: "resolving", code: action.code, request: action.request };
    case "answer":
      return state.kind === "resolving" && state.request === action.request
        ? { kind: "resolved", code: state.code, match: action.match }
        : state;
    case "fail":
      return state.kind === "resolving" && state.request === action.request
        ? { kind: "failed", code: state.code, error: action.error }
        : state;
    case "reset":
      return state.kind === "idle" ? state : CODE_IDLE;
  }
}

/** A code's answer, once decided. */
export type CodeAnswer<O> = Extract<
  CodeResolution<O>,
  { readonly kind: "resolved" | "failed" }
>;

/** What drives a code resolver; a renderer passes the latest on every update. */
export interface CodeResolverOptions<O extends ChoiceOption, F, S> {
  /**
   * Where records come from; without one, `options` is the whole list. A
   * new object is not a reset: the latest functions serve the next request.
   */
  readonly source?: LookupSource<O, F, S> | undefined;
  /** The whole list, when there is no source. */
  readonly options?: readonly O[] | undefined;
  readonly filters: F;
  readonly abort: AbortFactory<S>;
  /**
   * The input's cache: its fresh pages answer a code with no request, and
   * the source's answers join it, so the suggestions open from them.
   */
  readonly cache: OptionCache<O>;
  readonly locale: Intl.LocalesArgument;
  /**
   * The fields a whole list matches a code on when no record has it, for
   * a `partial` answer. Default `["label", "description", "keywords"]`.
   */
  readonly matchFields?: readonly string[] | undefined;
  /** How long a source's answer is remembered, in milliseconds. Default 300 000. */
  readonly maxAge?: number | undefined;
  /** The clock, for tests. */
  readonly now?: (() => number) | undefined;
  /** The source failed (the input's `onLoadError`). */
  readonly onError?:
    ((error: unknown, query: OptionQuery<F>) => void) | undefined;
}

/**
 * One lookup's answers to its typed code. Listeners hear every change of
 * the state but those `setOptions` and `destroy` make.
 */
export interface CodeResolver<O extends ChoiceOption, F, S> {
  readonly getState: () => CodeResolution<O>;
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Silent. Filters that differ by value reset the resolution and forget
   * the answers remembered for the old ones.
   */
  readonly setOptions: (options: CodeResolverOptions<O, F, S>) => void;
  /**
   * Answers `text`, the code as typed. At once when the value held
   * (`held`, the options of the value), a fresh page loaded for this text,
   * a whole list or an answer remembered decides; else the source is asked
   * (`matchCode`, or `search`) and a promise of its answer returned,
   * settling with `null` when a newer `resolve`, a reset, new filters or
   * `destroy` supersedes it first. Each request aborts the one before.
   */
  readonly resolve: (
    text: string,
    held: readonly O[],
  ) => CodeAnswer<O> | Promise<CodeAnswer<O> | null>;
  /** The text was edited, reverted, picked over or cleared: idle again, aborting a request. */
  readonly reset: () => void;
  /**
   * Aborts a request and ignores every later answer. Silent, and the
   * resolver stays usable, so a second mount can use it again.
   */
  readonly destroy: () => void;
}

const DEFAULT_LOOKUP_MATCH_FIELDS: readonly string[] = [
  "label",
  "description",
  "keywords",
];

interface Remembered<O> {
  readonly match: CodeMatch<O>;
  readonly at: number;
}

interface InFlight<O> {
  readonly request: number;
  readonly abort: () => void;
  readonly settle: (answer: CodeAnswer<O> | null) => void;
}

/** Whether `match` names the records that have the code. */
function namesTheCode<O>(match: CodeMatch<O>): boolean {
  return match.kind === "exact" || match.kind === "several";
}

/** The answer from records a source's `matchCode` says have the code. */
function matchOfCodeRecords<O>(records: readonly O[]): CodeMatch<O> {
  const [first, ...rest] = records;
  if (first === undefined) {
    return { kind: "none" };
  }
  return rest.length === 0
    ? { kind: "exact", option: first }
    : { kind: "several", options: records };
}

/**
 * The resolver between a lookup's typed code and its records. It answers
 * from what is known first, and asks the source only when that cannot
 * decide: each request gets its own signal and number, a newer one aborts
 * it at once, and a late answer is ignored.
 */
export function createCodeResolver<O extends ChoiceOption, F, S>(
  initial: CodeResolverOptions<O, F, S>,
): CodeResolver<O, F, S> {
  let options = initial;
  let state: CodeResolution<O> = CODE_IDLE;
  let lastRequest = 0;
  let inFlight: InFlight<O> | null = null;
  const listeners = new Set<() => void>();
  // Answers by filters (as `filtersKey` writes them), then by code key.
  const remembered = new Map<string, Map<string, Remembered<O>>>();

  const now = (): number => (options.now ?? Date.now)();

  const transition = (action: CodeResolutionAction<O>): void => {
    const before = state;
    state = codeResolutionReducer(state, action);
    if (state !== before) {
      for (const listener of [...listeners]) {
        listener();
      }
    }
  };

  const release = (): void => {
    const flight = inFlight;
    inFlight = null;
    flight?.abort();
    flight?.settle(null);
  };

  const isLocal = (): boolean => options.source?.filtering === "local";

  /** `text` against a whole list: the records with the code, else what matches it. */
  const matchList = (list: readonly O[], text: string): CodeMatch<O> => {
    const { locale } = options;
    const same = matchCodeIn(list, text, locale);
    if (namesTheCode(same)) {
      return same;
    }
    const fields = options.matchFields ?? DEFAULT_LOOKUP_MATCH_FIELDS;
    const found = createOptionIndex(list, fields, locale)
      .search(text.trim(), "contains")
      .map((hit) => hit.option);
    return found.length === 0
      ? { kind: "none" }
      : { kind: "partial", options: found };
  };

  /** The answer without asking, or the source to ask when it is needed. */
  const decide = (
    text: string,
    held: readonly O[],
  ):
    | { readonly match: CodeMatch<O> }
    | { readonly ask: LookupSource<O, F, S> } => {
    const { source, locale, cache } = options;
    const key = codeKey(text, locale);
    if (key === "") {
      return { match: { kind: "none" } };
    }
    const own = matchCodeIn(held, text, locale);
    if (namesTheCode(own)) {
      return { match: own };
    }
    if (source === undefined) {
      return { match: matchList(options.options ?? [], text) };
    }
    const filters = filtersKey(options.filters);
    if (isLocal()) {
      const list = cache.readPage({ text: "", filters, cursor: null });
      if (list !== null) {
        return { match: matchList(list.options, text) };
      }
    } else {
      const page = cache.readPage({ text, filters, cursor: null });
      if (page !== null) {
        const loaded = matchCodeIn(page.options, text, locale);
        if (namesTheCode(loaded) || (page.next ?? null) === null) {
          return { match: loaded };
        }
      }
    }
    const answer = remembered.get(filters)?.get(key);
    const maxAge = options.maxAge ?? 300_000;
    return answer !== undefined && now() - answer.at <= maxAge
      ? { match: answer.match }
      : { ask: source };
  };

  /** Asks `source` for `text`'s records, then matches them as its path says. */
  const askSource = async (
    source: LookupSource<O, F, S>,
    text: string,
    signal: S,
  ): Promise<CodeMatch<O>> => {
    const { filters, cache } = options;
    if (source.matchCode !== undefined) {
      const records = await source.matchCode(text.trim(), { filters, signal });
      cache.addOptions(records);
      return matchOfCodeRecords(records);
    }
    const local = isLocal();
    const asked = local ? "" : text;
    const page = toOptionPage(
      await source.search({
        text: asked,
        filters,
        cursor: null,
        pageSize: source.pageSize ?? DEFAULT_SOURCE_PAGE_SIZE,
        signal,
      }),
    );
    cache.storePage(
      { text: asked, filters: filtersKey(filters), cursor: null },
      page,
    );
    return local
      ? matchList(page.options, text)
      : matchCodeIn(page.options, text, options.locale);
  };

  const ask = (
    source: LookupSource<O, F, S>,
    text: string,
  ): Promise<CodeAnswer<O> | null> => {
    lastRequest += 1;
    const request = lastRequest;
    const { signal, abort } = options.abort();
    const answered = Promise.withResolvers<CodeAnswer<O> | null>();
    inFlight = { request, abort, settle: answered.resolve };
    transition({ type: "start", code: text, request });
    const { filters } = options;
    const filtersText = filtersKey(filters);
    const key = codeKey(text, options.locale);
    Promise.resolve()
      .then(() => askSource(source, text, signal))
      .then(
        (match) => {
          if (inFlight?.request !== request) {
            return;
          }
          inFlight = null;
          let byCode = remembered.get(filtersText);
          if (byCode === undefined) {
            byCode = new Map();
            remembered.set(filtersText, byCode);
          }
          byCode.set(key, { match, at: now() });
          transition({ type: "answer", request, match });
          answered.resolve({ kind: "resolved", code: text, match });
        },
        (error: unknown) => {
          if (inFlight?.request !== request) {
            return;
          }
          inFlight = null;
          transition({ type: "fail", request, error });
          options.onError?.(error, { text, filters });
          answered.resolve({ kind: "failed", code: text, error });
        },
      );
    return answered.promise;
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
      const previous = options;
      options = next;
      if (sameFilters(previous.filters, next.filters)) {
        return;
      }
      remembered.delete(filtersKey(previous.filters));
      release();
      state = codeResolutionReducer(state, { type: "reset" });
    },
    resolve: (text, held) => {
      release();
      const decided = decide(text, held);
      if ("ask" in decided) {
        return ask(decided.ask, text);
      }
      const { match } = decided;
      transition({ type: "decide", code: text, match });
      return { kind: "resolved", code: text, match };
    },
    reset: () => {
      release();
      transition({ type: "reset" });
    },
    destroy: () => {
      release();
      state = codeResolutionReducer(state, { type: "reset" });
    },
  };
}

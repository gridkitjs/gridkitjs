import {
  keyText,
  type ChangeSource,
  matchOption,
  type ChoiceOption,
  type FieldMessage,
  type FormsMessages,
  type KeyLookup,
  type LoadedOptions,
  type LoadErrorEvent,
  type MatchMode,
  type OptionCache,
  type OptionKey,
  type OptionMatcher,
  type OptionSourceController,
  type SourceState,
} from "@gridkitjs/forms-core";
import { useCallback, useMemo, useRef } from "react";
import { NO_OPTIONS, optionFinder } from "./selectModel";
import { useOptionSource, type OptionSource } from "./useOptionSource";

/** What `useChoiceOptions` reads, on every render. */
export interface ChoiceOptionsProps<K extends OptionKey, T, F> {
  readonly options: readonly ChoiceOption<K, T>[];
  readonly valueOptions: readonly ChoiceOption<K, T>[];
  readonly source: OptionSource<ChoiceOption<K, T>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<ChoiceOption<K, T>> | undefined;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<K, T>>;
  readonly matchFields: readonly string[];
  readonly locale: Intl.LocalesArgument;
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  /**
   * Whether keys of the value no option holds are asked of the source's
   * `resolve`; not when free text is a key.
   */
  readonly resolves: boolean;
}

/** Where a choice input's options and their labels stand, as a render reads them. */
export interface ChoiceOptions<K extends OptionKey, T, F> {
  readonly controller: OptionSourceController<
    ChoiceOption<K, T>,
    F,
    AbortSignal
  >;
  readonly sourced: boolean;
  readonly state: SourceState<ChoiceOption<K, T>, F>;
  /** The source's result shown: its last answer, kept while a newer one loads. */
  readonly loaded: LoadedOptions<ChoiceOption<K, T>> | null;
  /** The options the list is made from: the local ones, or the source's loaded ones. */
  readonly listed: readonly ChoiceOption<K, T>[];
  /** The source has another page. */
  readonly pagedMore: boolean;
  readonly busy: boolean;
  readonly failed: boolean;
  /** The option of a key: a local one, one of `valueOptions`, or one the source's cache holds. */
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  /** What is known of a key's option: `unresolved` without a source's `resolve`. */
  readonly lookupOf: (key: K) => KeyLookup<ChoiceOption<K, T>>["kind"];
  /** Asks the source for the labels of `keys` no option holds, each once until `askAgain`. */
  readonly resolveMissing: (keys: readonly K[]) => void;
  /** Keys whose labels failed to load may be asked again. */
  readonly askAgain: () => void;
  /** The list opened: a source is asked for `query`, at once unless the list opened from typing. */
  readonly opened: (typing: boolean, query: string) => void;
  /**
   * The search text changed while the list shows: a source is asked for
   * it, unless the change only dropped or settled it.
   */
  readonly searched: (query: string, source: ChangeSource) => void;
  /** A warning for each of `keys` the source no longer has. */
  readonly missingNotices: (
    keys: readonly K[],
    messages: FormsMessages,
  ) => readonly FieldMessage[];
}

/** What a list shows from a source's state: its result, or the one it keeps while loading. */
function loadedOf<O, F>(state: SourceState<O, F>): LoadedOptions<O> | null {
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
 * A choice input's options, local or from a `source` through
 * `useOptionSource`, and the labels of its value: from the options, from
 * `valueOptions`, or asked of the source's `resolve`. A key the source no
 * longer has stays, with a warning.
 */
export function useChoiceOptions<K extends OptionKey, T, F>({
  options,
  valueOptions,
  source,
  filters,
  cache,
  match,
  matchFields,
  locale,
  onLoadError,
  resolves,
}: ChoiceOptionsProps<K, T, F>): ChoiceOptions<K, T, F> {
  type O = ChoiceOption<K, T>;
  const matchesOption = useCallback(
    (option: O, text: string): boolean => {
      const context = {
        mode: "contains" as const,
        locale,
        fields: matchFields,
      };
      if (typeof match !== "function") {
        return matchOption(option, text, { ...context, mode: match }) !== null;
      }
      const found = match(option, text, {
        ...context,
        defaultMatch: (candidate, query) =>
          matchOption(candidate, query, context),
      });
      return found !== null && found !== false;
    },
    [match, matchFields, locale],
  );
  const view = useOptionSource<O, F>({
    source,
    // Without filters of the app's, `F` is `undefined`.
    filters: filters as F,
    cache,
    match: matchesOption,
    onLoadError,
  });
  const { controller, sourced, lookup, state } = view;
  const resolvable = sourced && source?.resolve !== undefined && resolves;

  const knownOption = useMemo(
    () => optionFinder([...options, ...valueOptions]),
    [options, valueOptions],
  );
  // Labels arrive in the source's cache, and `lookup` changes with each.
  const optionOf = useCallback(
    (key: K): O | null => {
      const local = knownOption(key);
      if (local !== null) {
        return local;
      }
      const found = lookup(key);
      return found.kind === "known" ? found.option : null;
    },
    [knownOption, lookup],
  );
  const lookupOf = useCallback(
    (key: K): KeyLookup<O>["kind"] => {
      if (optionOf(key) !== null) {
        return "known";
      }
      return resolvable ? lookup(key).kind : "unresolved";
    },
    [optionOf, resolvable, lookup],
  );

  // Keys whose labels were asked of the source since the list last opened.
  const asked = useRef(new Set<string>());
  const resolveMissing = useCallback(
    (keys: readonly K[]): void => {
      if (!resolvable) {
        return;
      }
      const ask = keys.filter(
        (key) =>
          knownOption(key) === null &&
          lookup(key).kind === "unresolved" &&
          !asked.current.has(keyText(key)),
      );
      if (ask.length > 0) {
        controller.resolve(ask);
        for (const key of ask) {
          asked.current.add(keyText(key));
        }
      }
    },
    [resolvable, knownOption, lookup, controller],
  );
  const askAgain = useCallback(() => {
    asked.current.clear();
  }, []);

  const missingNotices = useCallback(
    (keys: readonly K[], messages: FormsMessages): readonly FieldMessage[] =>
      resolvable
        ? keys
            .filter((key) => lookupOf(key) === "missing")
            .map((key) => ({
              severity: "warning",
              text: messages.optionMissing(keyText(key)),
              code: "optionMissing",
              source: "validate",
            }))
        : [],
    [resolvable, lookupOf],
  );

  const opened = (typing: boolean, query: string): void => {
    if (!sourced) {
      return;
    }
    if (typing) {
      controller.query(query);
    } else {
      controller.queryNow(query);
    }
  };
  const searched = (query: string, source: ChangeSource): void => {
    if (
      sourced &&
      source !== "revert" &&
      source !== "picker" &&
      source !== "api"
    ) {
      controller.query(query);
    }
  };

  const loaded = sourced ? loadedOf(state) : null;
  return {
    controller,
    sourced,
    state,
    loaded,
    listed: sourced ? (loaded?.options ?? NO_OPTIONS) : options,
    pagedMore: loaded !== null && loaded.next !== null,
    busy: state.kind === "waiting" || state.kind === "loading",
    failed: state.kind === "failed",
    optionOf,
    lookupOf,
    resolveMissing,
    askAgain,
    opened,
    searched,
    missingNotices,
  };
}

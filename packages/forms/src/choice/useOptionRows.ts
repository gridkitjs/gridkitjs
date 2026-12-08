import {
  canSelectAll,
  createOptionIndex,
  flattenOptions,
  foldText,
  scopeState,
  type ChoiceOption,
  type FormsMessages,
  type MatchMode,
  type NavigableRow,
  type OptionAction,
  type OptionKey,
  type OptionMatch,
  type OptionMatcher,
  type OptionRow,
} from "@gridkitjs/forms-core";
import { useCallback, useMemo } from "react";
import type { ActionState } from "./OptionList";

/** What `useOptionRows` reads, on every render. */
export interface OptionRowsProps<K extends OptionKey, T> {
  /** The options the list is made from. */
  readonly listed: readonly ChoiceOption<K, T>[];
  readonly query: string;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<K, T>>;
  readonly matchFields: readonly string[];
  readonly locale: Intl.LocalesArgument;
  /** A source filters by itself: its options all show, the matches marked. */
  readonly sourced: boolean;
  readonly chosenKeys: readonly K[];
  /** The most keys the value may hold, or `null`. */
  readonly limit: number | null;
  /** Options by their folded label: a query naming one creates nothing. */
  readonly byLabel: ReadonlyMap<string, ChoiceOption<K, T>>;
  /** A query no label matches may be created: `onCreate`, with a search box. */
  readonly canCreate: boolean;
  /** The "Select all" row's scope, shown above any options, or `null` for none. */
  readonly selectAll: "matching" | "loaded" | "all" | null;
  /** A "Try again" row: the source failed. */
  readonly retry: boolean;
  readonly strings: FormsMessages;
  /** "Select all" waits on the source. */
  readonly selectingAll: boolean;
  /** A creation waits on the app. */
  readonly creating: boolean;
}

/** The rows a choice list draws, and how each stands. */
export interface OptionRows<K extends OptionKey, T> {
  /** The options the search leaves, in order. */
  readonly shownOptions: readonly ChoiceOption<K, T>[];
  readonly matches: ReadonlyMap<ChoiceOption<K, T>, OptionMatch>;
  readonly rows: readonly OptionRow<ChoiceOption<K, T>>[];
  readonly navigableRows: readonly NavigableRow[];
  /** The first chosen option's row, or `null`. */
  readonly chosenRow: number | null;
  /** The value holds as many keys as it may. */
  readonly atLimit: boolean;
  /** The text a "Create" row would create, or `null` for none. */
  readonly createText: string | null;
  /** Disabled, or past the limit and not chosen. */
  readonly isDisabled: (option: ChoiceOption<K, T>) => boolean;
  readonly isSelected: (option: ChoiceOption<K, T>) => boolean;
  /** A row that acts as the list draws it: its label, tick, spinner and whether it can be chosen. */
  readonly describeAction: (action: OptionAction) => ActionState;
}

/**
 * The rows of a choice list: the options the query leaves (all of a
 * source's, which filters by itself), under their groups, between the
 * rows that act ("Select all" first, "Try again" and "Create" last).
 */
export function useOptionRows<K extends OptionKey, T>({
  listed,
  query,
  match,
  matchFields,
  locale,
  sourced,
  chosenKeys,
  limit,
  byLabel,
  canCreate,
  selectAll,
  retry,
  strings,
  selectingAll,
  creating,
}: OptionRowsProps<K, T>): OptionRows<K, T> {
  type O = ChoiceOption<K, T>;
  const index = useMemo(
    () => createOptionIndex(listed, matchFields, locale),
    [listed, matchFields, locale],
  );
  const { shownOptions, matches } = useMemo(() => {
    const found = new Map<O, OptionMatch>();
    if (query.trim() === "") {
      return { shownOptions: listed, matches: found };
    }
    const hits =
      typeof match === "function"
        ? index.search(query, "contains", match)
        : index.search(query, match);
    for (const hit of hits) {
      found.set(hit.option, hit.match);
    }
    return {
      shownOptions: sourced ? listed : hits.map((hit) => hit.option),
      matches: found,
    };
  }, [index, listed, query, match, sourced]);

  // Asked of every row, so a set: a list of thousands, thousands of them
  // chosen, would otherwise search the keys once per row.
  const chosen = useMemo(() => new Set<K>(chosenKeys), [chosenKeys]);
  const atLimit = limit !== null && chosenKeys.length >= limit;
  const isDisabled = useCallback(
    (option: O): boolean =>
      option.disabled === true || (atLimit && !chosen.has(option.value)),
    [atLimit, chosen],
  );
  const isSelected = useCallback(
    (option: O): boolean => chosen.has(option.value),
    [chosen],
  );

  const exactMatch = byLabel.get(foldText(query.trim(), locale).text) ?? null;
  const createText =
    canCreate && query.trim() !== "" && exactMatch === null
      ? query.trim()
      : null;
  const rows = useMemo(
    () =>
      flattenOptions(shownOptions, {
        start:
          selectAll === null || shownOptions.length === 0
            ? []
            : [{ kind: "selectAll", scope: selectAll }],
        end: [
          ...(retry ? [{ kind: "retry" } as const] : []),
          ...(createText === null
            ? []
            : [{ kind: "create", text: createText } as const]),
        ],
      }),
    [shownOptions, selectAll, retry, createText],
  );
  const navigableRows = useMemo(
    () =>
      rows.map((row) => ({
        kind: row.kind,
        disabled: row.kind === "option" && isDisabled(row.option),
      })),
    [rows, isDisabled],
  );
  const chosenRow = useMemo(() => {
    const found = rows.findIndex(
      (row) => row.kind === "option" && chosen.has(row.option.value),
    );
    return found === -1 ? null : found;
  }, [rows, chosen]);

  const describeAction = useCallback(
    (action: OptionAction): ActionState => {
      switch (action.kind) {
        case "selectAll": {
          const scope = scopeState(chosenKeys, shownOptions);
          return {
            label:
              action.scope === "loaded"
                ? strings.selectAllLoaded(shownOptions.length)
                : strings.selectAll,
            checked:
              scope === "all" ? true : scope === "some" ? "mixed" : false,
            busy: selectingAll,
            disabled:
              scope !== "all" && !canSelectAll(chosenKeys, shownOptions, limit),
          };
        }
        case "create":
          return {
            label: strings.createOption(action.text),
            checked: null,
            busy: creating,
            disabled: false,
          };
        case "retry":
          return {
            label: strings.retry,
            checked: null,
            busy: false,
            disabled: false,
          };
      }
    },
    [chosenKeys, shownOptions, strings, selectingAll, limit, creating],
  );

  return {
    shownOptions,
    matches,
    rows,
    navigableRows,
    chosenRow,
    atLimit,
    createText,
    isDisabled,
    isSelected,
    describeAction,
  };
}

/** What choosing each kind of row does. */
export interface RowChoosers<K extends OptionKey, T> {
  readonly selectAll: (nativeEvent: Event) => void;
  readonly create: (text: string, nativeEvent: Event) => void;
  readonly retry: () => void;
  readonly option: (option: ChoiceOption<K, T>, nativeEvent: Event) => void;
}

/** Chooses the row at `row`: an option, or a row that acts unless it is disabled. Headers choose nothing. */
export function chooseRow<K extends OptionKey, T>(
  { rows, describeAction }: OptionRows<K, T>,
  row: number,
  nativeEvent: Event,
  choosers: RowChoosers<K, T>,
): void {
  const shown = rows[row];
  if (shown === undefined || shown.kind === "header") {
    return;
  }
  if (shown.kind === "option") {
    choosers.option(shown.option, nativeEvent);
    return;
  }
  const { action } = shown;
  if (describeAction(action).disabled) {
    return;
  }
  switch (action.kind) {
    case "selectAll":
      choosers.selectAll(nativeEvent);
      return;
    case "create":
      choosers.create(action.text, nativeEvent);
      return;
    case "retry":
      choosers.retry();
      return;
  }
}

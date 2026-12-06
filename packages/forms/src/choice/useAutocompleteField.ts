import type {
  AutocompleteDetails,
  ChangeSource,
  ChoiceOption,
  LoadErrorEvent,
  MatchMode,
  OptionCache,
  OptionKey,
  OptionMatcher,
  QueryChangeEvent,
  Validator,
} from "@gridkitjs/forms-core";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  type Ref,
  type RefCallback,
} from "react";
import { useFieldContext } from "../field/fieldContext";
import { setRef } from "../refs";
import { useFormSettings } from "../settings";
import {
  autocompleteKind,
  autocompleteValidators,
  optionNamed,
} from "./autocompleteModel";
import { NO_OPTIONS } from "./selectModel";
import {
  useAutocompleteQuery,
  type AutocompleteQuery,
} from "./useAutocompleteQuery";
import {
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
} from "./useChoiceField";
import { useChoiceOptions, type ChoiceOptions } from "./useChoiceOptions";
import { useOptionsByLabel } from "./useCreateOption";
import type { OptionSource } from "./useOptionSource";

/** What `useAutocompleteField` reads, on every render. */
export interface AutocompleteFieldProps<K extends OptionKey, T, F> {
  /** The props the field reads, but for its validators. */
  readonly field: Omit<
    ChoiceFieldProps<string, AutocompleteDetails<ChoiceOption<K, T>>>,
    "validators" | "notices"
  >;
  readonly ref: Ref<HTMLInputElement> | undefined;
  readonly options: readonly ChoiceOption<K, T>[];
  readonly source: OptionSource<ChoiceOption<K, T>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<ChoiceOption<K, T>> | undefined;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<K, T>>;
  readonly matchFields: readonly string[];
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  readonly validate:
    Validator<string> | readonly Validator<string>[] | undefined;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The query changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
}

/** What `useAutocompleteField` gives the autocomplete. */
export interface AutocompleteField<K extends OptionKey, T, F> {
  readonly choice: ChoiceField<string, AutocompleteDetails<ChoiceOption<K, T>>>;
  readonly catalog: ChoiceOptions<K, T, F>;
  readonly typing: AutocompleteQuery;
  /** The query, as this render draws it: the text, less an inline completion. */
  readonly query: string;
  /** The query now, between renders. */
  readonly current: () => string;
  /** The key of the option the value is the label of. */
  readonly chosenKeys: readonly K[];
  readonly locale: Intl.LocalesArgument;
}

const TYPED: ReadonlySet<ChangeSource> = new Set(["typing", "paste", "drop"]);
const NO_KEYS: readonly never[] = [];

/**
 * An autocomplete bound to its field: its options, its `ChoiceKind` and
 * validators through `useChoiceField` with the box's text as the field's,
 * and its query, which `onQueryChange` hears as it is typed and as a
 * pick, a clear, a revert or the app's value sets it.
 */
export function useAutocompleteField<K extends OptionKey, T, F>({
  field,
  ref,
  options,
  source,
  filters,
  cache,
  match,
  matchFields,
  onLoadError,
  validate,
  onQueryChange,
  onQuery,
}: AutocompleteFieldProps<K, T, F>): AutocompleteField<K, T, F> {
  const settings = useFormSettings();
  const context = useFieldContext();
  const needsValue = field.required === true || context?.required === true;
  const locale = field.locale ?? (context?.settings ?? settings).locale;

  const catalog = useChoiceOptions<K, T, F>({
    options,
    valueOptions: NO_OPTIONS,
    source,
    filters,
    cache,
    match,
    matchFields,
    locale,
    onLoadError,
    resolves: false,
  });
  const byLabel = useOptionsByLabel(catalog.listed, locale, true);
  const typing = useAutocompleteQuery(field.value ?? field.defaultValue ?? "");
  const { queryOf } = typing;
  const kind = useMemo(
    () => autocompleteKind(byLabel, locale, queryOf),
    [byLabel, locale, queryOf],
  );
  const validators = useMemo(
    () => autocompleteValidators(needsValue, validate),
    [needsValue, validate],
  );
  const adoptControl = useCallback<RefCallback<HTMLElement>>(
    (element) => {
      const release =
        element instanceof HTMLInputElement ? setRef(ref, element) : null;
      return () => {
        release?.();
      };
    },
    [ref],
  );
  const choice = useChoiceField(
    {
      ...field,
      validators,
      onInput: (event) => {
        field.onInput?.(event);
        if (typing.heardInput(event.source, event.nativeEvent)) {
          report(event.source, event.nativeEvent);
        }
      },
      onChange: (event) => {
        field.onChange?.(event);
        if (!TYPED.has(event.source)) {
          typing.heardChange(event.source, event.nativeEvent);
        }
      },
    },
    kind,
    true,
    adoptControl,
  );
  const { controller, state } = choice;
  const current = (): string => queryOf(controller.getState());

  function report(source: ChangeSource, nativeEvent: Event | null): void {
    const next = current();
    const previousQuery = typing.moved(next);
    if (previousQuery !== null) {
      onQueryChange?.({ query: next, previousQuery, source, nativeEvent });
      onQuery(next, source);
    }
  }

  // A pick, a clear, a revert or the app's value sets the query too.
  useLayoutEffect(() => {
    const changed = typing.takeCause();
    report(changed?.source ?? "api", changed?.nativeEvent ?? null);
  });

  const { value } = state;
  const chosenKeys = useMemo(() => {
    const named = optionNamed(byLabel, value, locale);
    return named?.label === value ? [named.value] : NO_KEYS;
  }, [byLabel, value, locale]);

  const { written } = typing;
  const query =
    state.draft.kind !== "text"
      ? choice.text
      : written?.full === choice.query
        ? written.typed
        : choice.query;

  return { choice, catalog, typing, query, current, chosenKeys, locale };
}

import {
  findDuplicateKeys,
  type ChangeSource,
  type ChoiceOption,
  type FormsMessages,
  type LoadErrorEvent,
  type MatchMode,
  type OptionCache,
  type OptionKey,
  type OptionMatcher,
  type QueryChangeEvent,
  type Validator,
} from "@gridkitjs/forms-core";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  type Ref,
} from "react";
import { warnOnce } from "../dev";
import { useFieldContext } from "../field/fieldContext";
import { useFormSettings } from "../settings";
import { selectKind, selectValidators, type SelectShape } from "./selectModel";
import {
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
} from "./useChoiceField";
import { useChoiceOptions, type ChoiceOptions } from "./useChoiceOptions";
import {
  useChoiceQuery,
  useQueryText,
  type ChoiceQuery,
} from "./useChoiceQuery";
import { useOptionsByLabel } from "./useCreateOption";
import type { OptionSource } from "./useOptionSource";

/** What `useSelectField` reads, on every render. */
export interface SelectFieldProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> {
  /** The props the field reads, but for its validators, notices and replies. */
  readonly field: Omit<
    ChoiceFieldProps<V, D>,
    "validators" | "notices" | "replies"
  >;
  readonly ref: Ref<HTMLElement> | undefined;
  readonly shape: SelectShape<K, T, V, D>;
  readonly options: readonly ChoiceOption<K, T>[];
  readonly valueOptions: readonly ChoiceOption<K, T>[];
  readonly source: OptionSource<ChoiceOption<K, T>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<ChoiceOption<K, T>> | undefined;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<K, T>>;
  readonly matchFields: readonly string[];
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  readonly searchable: boolean;
  readonly allowCustomValue: boolean;
  /** Options can be created from the search text: `onCreate`. */
  readonly creates: boolean;
  readonly maxCount: number | undefined;
  readonly minCount: number | undefined;
  readonly validate: Validator<V> | readonly Validator<V>[] | undefined;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The search text changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
  /** The component's name, for warnings. Default `"Select"`. */
  readonly name?: string | undefined;
  /**
   * Whether the search box's text is the field's own. Default: with a
   * search box and one value; a list always in view holds its query apart.
   */
  readonly searchText?: boolean | undefined;
}

/** What `useSelectField` gives the select. */
export interface SelectField<K extends OptionKey, T, F, V, D extends object> {
  readonly choice: ChoiceField<V, D>;
  /** The keys of the value. */
  readonly chosenKeys: readonly K[];
  readonly catalog: ChoiceOptions<K, T, F>;
  readonly search: ChoiceQuery;
  /** Options by their folded label, while free text or a creation can name one. */
  readonly byLabel: ReadonlyMap<string, ChoiceOption<K, T>>;
  readonly locale: Intl.LocalesArgument;
  /** The search box's text is the field's own: one value. */
  readonly searchText: boolean;
  /** Free text no label matches commits as the key. */
  readonly customValue: boolean;
}

/**
 * A select bound to its field: its options and their labels, its
 * `ChoiceKind` and validators through `useChoiceField`, and its search
 * text. A key whose option the source no longer has warns beside the
 * validators' messages.
 */
export function useSelectField<K extends OptionKey, T, F, V, D extends object>({
  field,
  ref,
  shape,
  options,
  valueOptions,
  source,
  filters,
  cache,
  match,
  matchFields,
  onLoadError,
  searchable,
  allowCustomValue,
  creates,
  maxCount,
  minCount,
  validate,
  onQueryChange,
  onQuery,
  name = "Select",
  searchText = searchable && !shape.multiple,
}: SelectFieldProps<K, T, F, V, D>): SelectField<K, T, F, V, D> {
  const settings = useFormSettings();
  const context = useFieldContext();
  const needsValue = field.required === true || context?.required === true;
  const customValue = allowCustomValue && searchText;
  // The locale `useChoiceField` settles on, wanted before it is called.
  const locale = field.locale ?? (context?.settings ?? settings).locale;

  useEffect(() => {
    const duplicates = findDuplicateKeys(options);
    if (duplicates.length > 0) {
      warnOnce(
        `${name}-duplicates:${duplicates.join(",")}`,
        `${name} was given more than one option with the key ${duplicates.map((key) => `"${key}"`).join(", ")}; the first gives the label.`,
      );
    }
  }, [name, options]);
  useEffect(() => {
    if (allowCustomValue && !searchText) {
      warnOnce(
        "select-custom-value",
        "Select takes allowCustomValue only with searchable and one value; it is ignored.",
      );
    }
  }, [allowCustomValue, searchText]);

  const catalog = useChoiceOptions<K, T, F>({
    options,
    valueOptions,
    source,
    filters,
    cache,
    match,
    matchFields,
    locale,
    onLoadError,
    resolves: !customValue,
  });
  const { optionOf, missingNotices } = catalog;
  // The query of a search box holding only a query: several values.
  const typed = useQueryText();
  const byLabel = useOptionsByLabel(
    catalog.listed,
    locale,
    customValue || creates,
  );
  const kind = useMemo(
    () =>
      selectKind({
        shape,
        optionOf,
        searchText,
        customValue,
        byLabel,
        locale,
        typedQuery: typed.read,
      }),
    [shape, optionOf, searchText, customValue, byLabel, locale, typed.read],
  );
  const validators = useMemo(
    () => selectValidators({ shape, needsValue, maxCount, minCount, validate }),
    [shape, needsValue, maxCount, minCount, validate],
  );
  const notices = useCallback(
    (value: V | null, messages: FormsMessages) =>
      missingNotices(shape.keys(value), messages),
    [missingNotices, shape],
  );
  const choice = useChoiceField(
    {
      ...field,
      validators,
      notices,
      onInput: (event) => {
        field.onInput?.(event);
        reportInput(event.source, event.nativeEvent);
      },
    },
    kind,
    searchText,
    ref,
  );
  const search = useChoiceQuery({
    searchable,
    searchText,
    keepsFreeText: customValue,
    controller: choice.controller,
    draft: choice.query,
    typed,
    control: choice.control,
    onQueryChange,
    onQuery,
  });
  function reportInput(source: ChangeSource, nativeEvent: Event | null): void {
    search.report(source, nativeEvent);
  }

  const { value } = choice.state;
  const chosenKeys = useMemo(() => shape.keys(value), [shape, value]);
  // Keys of the value whose labels nothing holds yet are asked of the
  // source; each once, until the list opens again.
  const { resolveMissing } = catalog;
  useLayoutEffect(() => {
    resolveMissing(chosenKeys);
  }, [resolveMissing, chosenKeys]);

  return {
    choice,
    chosenKeys,
    catalog,
    search,
    byLabel,
    locale,
    searchText,
    customValue,
  };
}

import {
  addKeys,
  canSelectAll,
  choiceDetails,
  clearKeys,
  createOptionIndex,
  DEFAULT_MATCH_FIELDS,
  findDuplicateKeys,
  flattenOptions,
  foldText,
  hasKey,
  keyText,
  matchOption,
  maxCountRule,
  minCountRule,
  moveActive,
  parsed,
  rangeKeys,
  removeKeys,
  requiredChoiceRule,
  sameKey,
  sameKeys,
  scopeState,
  selectAll,
  singleChoiceDetails,
  toggleKey,
  toKeyList,
  valueKeys,
  type ChangeSource,
  type ChoiceDetails,
  type ChoiceOption,
  type CreateEvent,
  type DisabledOptions,
  type FieldMessage,
  type FormsMessages,
  type HighlightChangeEvent,
  type KeyList,
  type KeyLookup,
  type LoadErrorEvent,
  type LoadedOptions,
  type MatchMode,
  type NavigableRow,
  type OptionAction,
  type OptionCache,
  type OptionKey,
  type OptionMatch,
  type OptionMatcher,
  type OptionRow,
  type ParseResult,
  type PopupCloseReason,
  type PopupOpenChange,
  type PopupOpenReason,
  type QueryChangeEvent,
  type SingleChoiceDetails,
  type SourceState,
  type Validator,
} from "@gridkitjs/forms-core";
import {
  abortSignals,
  attachCombobox,
  createChoiceAnnouncer,
  type AttachedCombobox,
  type AttachedListbox,
  type ChoiceAnnouncer,
  type ComboboxOptions,
  type ListboxActivation,
  type ListboxChoice,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { warnOnce } from "../dev";
import { DisplayValue } from "../DisplayValue";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { usePickerPopup } from "../picker/usePickerPopup";
import { useFormSettings } from "../settings";
import {
  ChevronDownIcon,
  ControlBox,
  densityClass,
  hasNode,
  InputFrame,
  joinIds,
  keepFocus,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import type { InputBaseProps } from "../text/textInputProps";
import {
  validatorsOf,
  type FieldInputProps,
  type InputHandle,
} from "../useFieldInput";
import { ChipList, type Chip, type ChipListHandle } from "./ChipList";
import { ChoicePopup } from "./ChoicePopup";
import {
  OptionList,
  type ActionState,
  type OptionColumn,
  type OptionState,
} from "./OptionList";
import { queryOf, useChoiceField, type ChoiceKind } from "./useChoiceField";
import { useOptionSource, type OptionSource } from "./useOptionSource";

/** What a choice input does from code, besides what every input does. */
export interface ChoiceHandle<V> extends InputHandle<V> {
  /** Opens the popup, focusing the control first. */
  open(): void;
  close(): void;
  /** Forgets the source's cached pages and, if the list shows, asks again. */
  reload(): void;
}

/** The props every `Select` takes, whatever its value. */
export interface SelectCommonProps<K extends OptionKey, T, F = undefined> {
  /**
   * The options, in the order they are listed; `group` draws them under
   * headers. With a `source`, options known without asking it.
   */
  readonly options?: readonly ChoiceOption<K, T>[] | undefined;
  /** Where the options come from when they are not a local list: a server, usually. */
  readonly source?: OptionSource<ChoiceOption<K, T>, F> | undefined;
  /** The source's dependent filters (a city list's country), compared by value. */
  readonly filters?: F | undefined;
  /** The options of the value, when the list does not hold them: their labels show at once. */
  readonly valueOptions?: readonly ChoiceOption<K, T>[] | undefined;
  /** The source's pages and labels, shared by every input on it. One per input by default. */
  readonly cache?: OptionCache<ChoiceOption<K, T>> | undefined;
  /** How the search text matches: a mode, or a matcher of your own. Default `"contains"`. */
  readonly match?: MatchMode | OptionMatcher<ChoiceOption<K, T>> | undefined;
  /** What the search text is matched against: `"label"`, `"description"`, `"keywords"`, column ids. Default label and keywords. */
  readonly matchFields?: readonly string[] | undefined;
  /** Draws an option's content your way; the tick stays the select's. */
  readonly renderOption?:
    ((option: ChoiceOption<K, T>, state: OptionState) => ReactNode) | undefined;
  /** Draws only the options in view. Default: above 100 rows, and always with a source. */
  readonly virtualize?: boolean | undefined;
  /** Whether the keys reach disabled options, announced as unavailable. Default `"skip"`. */
  readonly disabledOptions?: DisabledOptions | undefined;
  /** A text box that filters the list. Default: a button-like control. */
  readonly searchable?: boolean | undefined;
  /** Shown while nothing is chosen. Never a label. */
  readonly placeholder?: string | undefined;
  /** Inside the box, at the inline start. Read with the control. */
  readonly prefix?: ReactNode;
  /** Inside the box, at the inline end. Read with the control. */
  readonly suffix?: ReactNode;
  /** A button in the box that empties the field, shown while something is chosen. */
  readonly clearable?: boolean | undefined;
  /** Lays each option out as a row of these columns, under a header row. */
  readonly columns?: readonly OptionColumn[] | undefined;
  /** A select-only control's content: the chosen options drawn your way, in place of chips. */
  readonly renderValue?:
    ((options: readonly ChoiceOption<K, T>[]) => ReactNode) | undefined;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The search text changed: typed, or dropped as the popup closed. */
  readonly onQueryChange?:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The option the keys or the pointer are on changed. */
  readonly onHighlightChange?:
    | ((event: HighlightChangeEvent<ChoiceOption<K, T>, Event>) => void)
    | undefined;
  /** A request to the source failed. */
  readonly onLoadError?: ((event: LoadErrorEvent<F>) => void) | undefined;
  /**
   * Adds a "Create" row for search text no option's label matches. The
   * option it returns, at once or awaited, is chosen; `null` creates
   * nothing.
   */
  readonly onCreate?:
    | ((
        event: CreateEvent<Event>,
      ) => ChoiceOption<K, T> | null | Promise<ChoiceOption<K, T> | null>)
    | undefined;
  /** The focusable control: the `<button>`, or the `<input>` when searchable. */
  readonly ref?: Ref<HTMLElement> | undefined;
}

/** A `Select` holding one key, `null` when nothing is chosen. */
export interface SingleSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    SelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<ChoiceOption<K, T>>
      >,
      "ref" | "handleRef"
    >,
    Pick<
      FieldInputProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<ChoiceOption<K, T>>
      >,
      "onBeforeInput"
    > {
  readonly multiple?: false | undefined;
  /**
   * A searchable select with string keys: text no option's label matches
   * commits as the key itself.
   */
  readonly allowCustomValue?: boolean | undefined;
  readonly handleRef?: Ref<ChoiceHandle<K>> | undefined;
}

/** A `Select` holding several keys in the order chosen, `null` when none is. */
export interface MultipleSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    SelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        readonly K[],
        HTMLInputElement,
        ChoiceDetails<ChoiceOption<K, T>>
      >,
      "ref" | "handleRef"
    > {
  readonly multiple: true;
  /** The most options that can be chosen; a longer value from the app is an error. */
  readonly maxCount?: number | undefined;
  /** The fewest options a value may hold, once it holds one. */
  readonly minCount?: number | undefined;
  /** A "Select all" row at the top of the list. */
  readonly selectAll?: boolean | undefined;
  /** At most this many chips while the field is not focused; as many as fit by default. */
  readonly maxChips?: number | undefined;
  readonly handleRef?: Ref<ChoiceHandle<readonly K[]>> | undefined;
}

export type SelectProps<K extends OptionKey, T = unknown, F = undefined> =
  SingleSelectProps<K, T, F> | MultipleSelectProps<K, T, F>;

/** How a select's value holds its keys: one, or several. */
interface SelectShape<K extends OptionKey, T, V, D extends object> {
  readonly multiple: boolean;
  readonly keys: (value: V | null) => readonly K[];
  readonly fromKeys: (keys: readonly K[]) => V | null;
  readonly details: (
    value: V | null,
    previous: V | null,
    optionOf: (key: K) => ChoiceOption<K, T> | null,
    query: string,
  ) => D;
  readonly equals?: ((a: V, b: V) => boolean) | undefined;
}

function singleShape<K extends OptionKey, T>(): SelectShape<
  K,
  T,
  K,
  SingleChoiceDetails<ChoiceOption<K, T>>
> {
  return {
    multiple: false,
    keys: (value) => (value === null ? [] : [value]),
    fromKeys: (keys) => keys.at(-1) ?? null,
    details: singleChoiceDetails,
  };
}

function multipleShape<K extends OptionKey, T>(): SelectShape<
  K,
  T,
  readonly K[],
  ChoiceDetails<ChoiceOption<K, T>>
> {
  return {
    multiple: true,
    keys: valueKeys,
    fromKeys: toKeyList,
    details: choiceDetails,
    equals: sameKeys,
  };
}

/** The props `SelectControl` draws from: either kind of select, and its shape. */
type SelectControlProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> = SelectCommonProps<K, T, F> &
  Omit<InputBaseProps<V, HTMLInputElement, D>, "ref" | "handleRef"> &
  Pick<FieldInputProps<V, HTMLInputElement, D>, "onBeforeInput"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly allowCustomValue?: boolean | undefined;
    readonly maxCount?: number | undefined;
    readonly minCount?: number | undefined;
    readonly selectAll?: boolean | undefined;
    readonly maxChips?: number | undefined;
    readonly handleRef?: Ref<ChoiceHandle<V>> | undefined;
  };

/** Above this many rows, a local list draws only the rows in view. */
const VIRTUALIZE_ABOVE = 100;

/** Closing for these leaves focus in the field, so a multiple select commits its ticks as it closes. */
const COMMITTING_CLOSES: ReadonlySet<PopupCloseReason> = new Set([
  "escape",
  "button",
  "scroll",
  "resize",
]);

const NO_OPTIONS: readonly never[] = [];

/** What asked for the popup, for where its active option starts. */
interface Opening {
  readonly reason: PopupOpenReason;
  readonly key: string | null;
  readonly altKey: boolean;
}

/** An option the user asked to create: answered at once, awaited, or refused. */
type Creation =
  | { readonly kind: "idle" }
  | { readonly kind: "waiting"; readonly text: string }
  | { readonly kind: "failed"; readonly text: string };

const NOT_CREATING: Creation = { kind: "idle" };

/** What the status line under the list says. */
interface Status {
  readonly kind: "loading" | "empty" | "error" | "hint";
  readonly text: string;
}

/** The option a key stands for, among `options`: the first that holds it. */
function optionFinder<K extends OptionKey, T>(
  options: readonly ChoiceOption<K, T>[],
): (key: K) => ChoiceOption<K, T> | null {
  const byText = new Map<string, ChoiceOption<K, T>>();
  for (const option of options) {
    const text = keyText(option.value);
    if (!byText.has(text)) {
      byText.set(text, option);
    }
  }
  return (key) => {
    const option = byText.get(keyText(key));
    return option !== undefined && sameKey(option.value, key) ? option : null;
  };
}

function navigable<O extends ChoiceOption>(
  rows: readonly OptionRow<O>[],
  isDisabled: (option: O) => boolean,
): NavigableRow[] {
  return rows.map((row) => ({
    kind: row.kind,
    disabled: row.kind === "option" && isDisabled(row.option),
  }));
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

/** Formats chosen labels as one text, "Red, Green and Blue", per locale. */
const listFormats = new Map<string, Intl.ListFormat>();

function listFormat(locale: Intl.LocalesArgument): Intl.ListFormat {
  const key = locale === undefined ? "" : String(locale);
  let format = listFormats.get(key);
  if (format === undefined) {
    format = new Intl.ListFormat(locale, { type: "conjunction" });
    listFormats.set(key, format);
  }
  return format;
}

function changeSourceOf(event: Event): ChangeSource {
  if (event instanceof InputEvent) {
    if (event.inputType === "insertFromPaste") {
      return "paste";
    }
    if (event.inputType === "insertFromDrop") {
      return "drop";
    }
  }
  return "typing";
}

/**
 * Where the active option starts as the popup opens. A select-only
 * control opens on the chosen option, else the first (Home and End on
 * the first and last; a printable key leaves it to type-ahead). A search
 * box opens on the first match as it is typed in, on the chosen option or
 * the first or last with ↓ or ↑, on the chosen option from a press, and
 * on nothing with Alt+↓ or F4.
 */
function openingRow(
  opening: Opening,
  searchable: boolean,
  rows: readonly NavigableRow[],
  chosen: number | null,
  query: string,
  typingHighlights: boolean,
  disabledOptions: DisabledOptions,
): number | null {
  const first = (): number | null =>
    moveActive(rows, null, { kind: "first" }, disabledOptions);
  const last = (): number | null =>
    moveActive(rows, null, { kind: "last" }, disabledOptions);
  if (opening.reason === "typing") {
    return searchable && query !== "" && typingHighlights ? first() : null;
  }
  if (!searchable) {
    switch (opening.key) {
      case "Home":
        return first();
      case "End":
        return last();
      default:
        return chosen ?? first();
    }
  }
  if (opening.key === "ArrowDown" && !opening.altKey) {
    return chosen ?? first();
  }
  if (opening.key === "ArrowUp") {
    return chosen ?? last();
  }
  return opening.reason === "button" ? chosen : null;
}

function isThenable<R>(value: R | Promise<R>): value is Promise<R> {
  return value instanceof Promise;
}

function SelectControl<K extends OptionKey, T, F, V, D extends object>({
  shape,
  options = NO_OPTIONS,
  source,
  filters,
  valueOptions = NO_OPTIONS,
  cache,
  match = "contains",
  matchFields = DEFAULT_MATCH_FIELDS,
  renderOption,
  virtualize,
  disabledOptions = "skip",
  searchable = false,
  placeholder,
  prefix,
  suffix,
  clearable = false,
  columns,
  renderValue,
  onOpenChange,
  onQueryChange,
  onHighlightChange,
  onLoadError,
  onCreate,
  allowCustomValue = false,
  maxCount,
  minCount,
  selectAll: selectAllRow = false,
  maxChips,
  ref,
  handleRef,
  required,
  validate,
  loading = false,
  density,
  autoFocus,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  onInput,
  ...props
}: SelectControlProps<K, T, F, V, D>) {
  type O = ChoiceOption<K, T>;
  const { multiple } = shape;
  const settings = useFormSettings();
  const field = useFieldContext();
  const needsValue = required === true || field?.required === true;
  // The search box's text is the field's own only with one value: chips
  // hold several, and the box holds only the query.
  const searchText = searchable && !multiple;
  const customValue = allowCustomValue && searchText;
  // The locale `useChoiceField` settles on, wanted before it is called.
  const locale = props.locale ?? (field?.settings ?? settings).locale;

  useEffect(() => {
    const duplicates = findDuplicateKeys(options);
    if (duplicates.length > 0) {
      warnOnce(
        `select-duplicates:${duplicates.join(",")}`,
        `Select was given more than one option with the key ${duplicates.map((key) => `"${key}"`).join(", ")}; the first gives the label.`,
      );
    }
  }, [options]);
  useEffect(() => {
    if (allowCustomValue && !searchText) {
      warnOnce(
        "select-custom-value",
        "Select takes allowCustomValue only with searchable and one value; it is ignored.",
      );
    }
  }, [allowCustomValue, searchText]);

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
  const sourceView = useOptionSource<O, F>({
    source,
    // Without filters of the app's, `F` is `undefined`.
    filters: filters as F,
    cache,
    match: matchesOption,
    onLoadError,
  });
  const { controller: sourceController, sourced, lookup } = sourceView;
  const sourceState = sourceView.state;
  const resolvable = sourced && source?.resolve !== undefined && !customValue;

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

  const latestQueryHandler = useRef(onQueryChange);
  const lastQuery = useRef("");
  // The query of a search box holding only a query: several values.
  const typed = useRef("");
  const queryInput = useRef<HTMLInputElement | null>(null);
  const [typedQuery, setTypedQuery] = useState("");

  const loaded = sourced ? loadedOf(sourceState) : null;
  const listed = sourced ? (loaded?.options ?? NO_OPTIONS) : options;
  // Options by their folded label: free text that names one is its key.
  const byLabel = useMemo(() => {
    const found = new Map<string, O>();
    if (customValue || onCreate !== undefined) {
      for (const option of listed) {
        const label = foldText(option.label, locale).text;
        if (!found.has(label)) {
          found.set(label, option);
        }
      }
    }
    return found;
  }, [customValue, onCreate, listed, locale]);
  const kind = useMemo<ChoiceKind<V, D>>(
    () => ({
      defaultFormat: (value, context) => {
        const labels = shape
          .keys(value)
          .map((key) => optionOf(key)?.label ?? keyText(key));
        return multiple
          ? listFormat(context.locale).format(labels)
          : (labels[0] ?? "");
      },
      defaultParse: (text, current): ParseResult<V> => {
        if (!customValue) {
          // Only a pick changes the value: typed text is a search.
          return parsed(current);
        }
        const wanted = foldText(text.trim(), locale).text;
        if (wanted === "") {
          return parsed(null);
        }
        const exact = byLabel.get(wanted);
        // `allowCustomValue` is for string keys, as its docs say: the text
        // is the key.
        const key = exact?.value ?? (text.trim() as K);
        return parsed(shape.fromKeys([key]));
      },
      details: (current, previous) =>
        shape.details(
          current.value,
          previous.value,
          optionOf,
          searchText ? queryOf(current) : typed.current,
        ),
      submitted: (value) => {
        const keys = shape.keys(value).map(keyText);
        return multiple ? keys : [keys[0] ?? ""];
      },
      equals: shape.equals,
    }),
    [shape, optionOf, multiple, customValue, locale, searchText, byLabel],
  );
  const validators = useMemo(
    (): readonly Validator<V>[] => [
      ...(needsValue ? [requiredChoiceRule<V>()] : []),
      ...(multiple && maxCount !== undefined
        ? [countRule(maxCountRule<K>(maxCount), shape)]
        : []),
      ...(multiple && minCount !== undefined
        ? [countRule(minCountRule<K>(minCount), shape)]
        : []),
      ...validatorsOf(validate),
    ],
    [needsValue, multiple, maxCount, minCount, shape, validate],
  );
  const notices = useCallback(
    (value: V | null, messages: FormsMessages): readonly FieldMessage[] =>
      resolvable
        ? shape
            .keys(value)
            .filter((key) => lookupOf(key) === "missing")
            .map((key) => ({
              severity: "warning",
              text: messages.optionMissing(keyText(key)),
              code: "optionMissing",
              source: "validate",
            }))
        : [],
    [resolvable, shape, lookupOf],
  );
  const choice = useChoiceField(
    {
      ...props,
      required,
      validators,
      notices,
      onInput: (event) => {
        onInput?.(event);
        reportQuery(event.source, event.nativeEvent);
      },
    },
    kind,
    searchText,
    ref,
  );
  const { controller, state, control, strings, setControl, setCarrier } =
    choice;

  /** The search text: the field's draft with one value, else the typed query. */
  function currentQuery(): string {
    return searchText ? queryOf(controller.getState()) : typed.current;
  }

  /**
   * Tells `onQueryChange` the search text, when it changed since it last
   * heard, and asks the source for it while the list shows.
   */
  function reportQuery(source: ChangeSource, nativeEvent: Event | null): void {
    const query = currentQuery();
    const previousQuery = lastQuery.current;
    if (query === previousQuery) {
      return;
    }
    lastQuery.current = query;
    latestQueryHandler.current?.({ query, previousQuery, source, nativeEvent });
    if (
      sourced &&
      isOpen.current &&
      source !== "revert" &&
      source !== "picker" &&
      source !== "api"
    ) {
      sourceController.query(query);
    }
  }
  useLayoutEffect(() => {
    latestQueryHandler.current = onQueryChange;
  });

  /** Sets the typed query of a search box holding only a query. */
  function setTyped(
    text: string,
    source: ChangeSource,
    nativeEvent: Event | null,
  ): void {
    const input = queryInput.current;
    if (input !== null && input.value !== text) {
      input.value = text;
    }
    typed.current = text;
    setTypedQuery(text);
    reportQuery(source, nativeEvent);
  }

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const controlId = choice.controlId;
  const listId = `${controlId}-list`;
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  const ownMessagesId = useOwnMessagesId(controlId);

  const [listbox, setListbox] = useState<AttachedListbox | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [creation, setCreation] = useState<Creation>(NOT_CREATING);
  const [selectingAll, setSelectingAll] = useState(false);
  // Keys whose labels were asked of the source since the list last opened.
  const asked = useRef(new Set<string>());
  const [focusWithin, setFocusWithin] = useState(false);
  const opening = useRef<Opening | null>(null);
  const isOpen = useRef(false);
  const changedWhileOpen = useRef(false);
  const activatedQuery = useRef<string | null>(null);
  const highlighted = useRef<O | null>(null);
  const combobox = useRef<AttachedCombobox | null>(null);
  const announcer = useRef<ChoiceAnnouncer | null>(null);
  const chipList = useRef<ChipListHandle>(null);
  // A creation or a "select all" waiting on the app, dropped as the list closes.
  const pending = useRef<{ readonly cancel: () => void } | null>(null);

  function cancelPending(): void {
    pending.current?.cancel();
    pending.current = null;
    setCreation(NOT_CREATING);
    setSelectingAll(false);
  }
  useEffect(
    () => () => {
      pending.current?.cancel();
    },
    [],
  );

  /** What closing does besides closing: drops the search text and the list, and commits ticks. */
  function afterClose(reason: PopupCloseReason): void {
    isOpen.current = false;
    setListbox(null);
    setActive(null);
    highlighted.current = null;
    announcer.current?.cancel();
    sourceController.close();
    cancelPending();
    combobox.current?.setOptions({
      ...comboboxOptions(),
      listbox: null,
      panel: null,
    });
    const dropped = reason === "picker" ? "picker" : "revert";
    if (searchText) {
      const current = controller.getState();
      // Free text typed before leaving stays, for the commit on leaving.
      const keepsText =
        customValue && (reason === "blur" || reason === "outside");
      if (queryOf(current) !== "" && !keepsText) {
        controller.change(current.value, {
          source: "revert",
          nativeEvent: null,
          input: null,
        });
      }
      reportQuery(dropped, null);
    } else if (searchable && typed.current !== "") {
      setTyped("", dropped, null);
    }
    if (multiple && changedWhileOpen.current && COMMITTING_CLOSES.has(reason)) {
      controller.commit("picker", null);
    }
    changedWhileOpen.current = false;
  }

  const popup = usePickerPopup({
    mode: "list",
    enabled: interactive,
    onOpenChange: (change) => {
      if (change.open) {
        opening.current ??= {
          reason: change.reason,
          key: null,
          altKey: false,
        };
        isOpen.current = true;
        changedWhileOpen.current = false;
        activatedQuery.current = null;
        // Labels that failed to load are asked again.
        asked.current.clear();
      }
      onOpenChange?.(change);
      if (change.open) {
        if (sourced) {
          if (change.reason === "typing") {
            sourceController.query(currentQuery());
          } else {
            sourceController.queryNow(currentQuery());
          }
        }
      } else {
        afterClose(change.reason);
      }
    },
  });
  const { open: openPopup, close: closePopup } = popup;
  const open = popup.state.kind === "open";
  const shownListbox = open ? listbox : null;

  const query = searchable ? (searchText ? choice.query : typedQuery) : "";
  const allRowCount = useMemo(
    () => (sourced ? 0 : flattenOptions(options).length),
    [sourced, options],
  );
  const windowed = virtualize ?? (sourced || allRowCount > VIRTUALIZE_ABOVE);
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
    // A source filters by itself: its options all show, the matches marked.
    return {
      shownOptions: sourced ? listed : hits.map((hit) => hit.option),
      matches: found,
    };
  }, [index, listed, query, match, sourced]);
  const optionCount = shownOptions.length;

  const exactMatch = byLabel.get(foldText(query.trim(), locale).text) ?? null;

  const { value } = state;
  const chosenKeys = useMemo(() => shape.keys(value), [shape, value]);
  const limit = multiple ? (maxCount ?? null) : null;
  const atLimit = limit !== null && chosenKeys.length >= limit;
  const isDisabled = useCallback(
    (option: O): boolean =>
      option.disabled === true ||
      (atLimit && !hasKey(chosenKeys, option.value)),
    [atLimit, chosenKeys],
  );
  const isSelected = useCallback(
    (option: O): boolean => hasKey(chosenKeys, option.value),
    [chosenKeys],
  );

  const pagedMore = loaded !== null && loaded.next !== null;
  const selectAllScope: OptionAction | null =
    multiple && selectAllRow && optionCount > 0
      ? {
          kind: "selectAll",
          scope:
            pagedMore && source?.allKeys !== undefined
              ? "all"
              : pagedMore
                ? "loaded"
                : "matching",
        }
      : null;
  const selectAllKind =
    selectAllScope?.kind === "selectAll" ? selectAllScope.scope : null;
  const failed = sourceState.kind === "failed";
  const createText =
    onCreate !== undefined &&
    searchable &&
    query.trim() !== "" &&
    exactMatch === null
      ? query.trim()
      : null;
  const rows = useMemo(
    () =>
      flattenOptions(shownOptions, {
        start:
          selectAllKind === null
            ? []
            : [{ kind: "selectAll", scope: selectAllKind }],
        end: [
          ...(failed ? [{ kind: "retry" } as const] : []),
          ...(createText === null
            ? []
            : [{ kind: "create", text: createText } as const]),
        ],
      }),
    [shownOptions, selectAllKind, failed, createText],
  );
  const navigableRows = useMemo(
    () => navigable(rows, isDisabled),
    [rows, isDisabled],
  );
  const chosenRow = useMemo(() => {
    const found = rows.findIndex(
      (row) => row.kind === "option" && hasKey(chosenKeys, row.option.value),
    );
    return found === -1 ? null : found;
  }, [rows, chosenKeys]);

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
            busy: creation.kind === "waiting",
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
    [chosenKeys, shownOptions, strings, selectingAll, limit, creation],
  );

  // What the list has settled on: its query, once a source answered it.
  const settled = !sourced
    ? query
    : sourceState.kind === "loaded"
      ? sourceState.query.text
      : null;
  const typingHighlights = !customValue;

  // As the popup opens, and then as the search settles on new options.
  useLayoutEffect(() => {
    if (shownListbox === null || settled === null) {
      return;
    }
    const opened = opening.current;
    if (opened !== null) {
      opening.current = null;
      activatedQuery.current = settled;
      shownListbox.activate(
        openingRow(
          opened,
          searchable,
          navigableRows,
          chosenRow,
          settled,
          typingHighlights,
          disabledOptions,
        ),
        opened.reason === "typing" ? "typing" : "open",
      );
    } else if (settled !== activatedQuery.current) {
      activatedQuery.current = settled;
      shownListbox.activate(
        settled === "" || !typingHighlights
          ? null
          : moveActive(navigableRows, null, { kind: "first" }, disabledOptions),
        "typing",
      );
    } else {
      return;
    }
    if (settled !== "") {
      announcer.current?.results(settled, optionCount);
    }
  }, [
    shownListbox,
    settled,
    searchable,
    navigableRows,
    chosenRow,
    typingHighlights,
    disabledOptions,
    optionCount,
  ]);

  const failedState = failed ? sourceState : null;
  useEffect(() => {
    if (failedState !== null) {
      announcer.current?.announce(strings.optionsFailed);
    }
  }, [failedState, strings]);

  // Keys of the value whose labels nothing holds yet are asked of the
  // source; each once, until the list opens again.
  useLayoutEffect(() => {
    if (!resolvable) {
      return;
    }
    const ask = chosenKeys.filter(
      (key) =>
        knownOption(key) === null &&
        lookup(key).kind === "unresolved" &&
        !asked.current.has(keyText(key)),
    );
    if (ask.length > 0) {
      sourceController.resolve(ask);
      for (const key of ask) {
        asked.current.add(keyText(key));
      }
    }
  }, [resolvable, chosenKeys, knownOption, sourceController, lookup]);

  function onActiveChange(row: number | null, by: ListboxActivation): void {
    setActive(row);
    const shown = row === null ? undefined : rows[row];
    const option = shown?.kind === "option" ? shown.option : null;
    const previousOption = highlighted.current;
    if (
      option === previousOption ||
      (option !== null &&
        previousOption !== null &&
        sameKey(option.value, previousOption.value))
    ) {
      return;
    }
    highlighted.current = option;
    onHighlightChange?.({
      option,
      previousOption,
      by: by === "list" ? "typing" : by,
      nativeEvent: null,
    });
  }

  /** Several values: the change to `next`, committed as the list closes or the field is left. */
  function changeKeys(
    next: KeyList<K>,
    source: ChangeSource,
    nativeEvent: Event | null,
  ): void {
    const before = shape.keys(controller.getState().value);
    if (sameKeys(before, next)) {
      return;
    }
    controller.change(shape.fromKeys(valueKeys(next)), {
      source,
      nativeEvent,
      input: null,
    });
    changedWhileOpen.current = true;
    const count = valueKeys(next).length;
    if (limit !== null && count >= limit && before.length < limit) {
      announcer.current?.announce(strings.maxChoicesReached(limit));
    } else {
      announcer.current?.selected(count);
    }
  }

  /** Several values: a chip removed, at once committed while the list is closed. */
  function removeKey(key: K, nativeEvent: Event | null): void {
    const before = shape.keys(controller.getState().value);
    const next = removeKeys(before, [key]);
    if (next === before) {
      return;
    }
    const kept = shape.fromKeys(valueKeys(next));
    if (isOpen.current) {
      controller.change(kept, { source: "remove", nativeEvent, input: null });
      changedWhileOpen.current = true;
    } else {
      controller.pick(kept, "remove", "remove", nativeEvent);
    }
    announcer.current?.announce(
      strings.choiceRemoved(optionOf(key)?.label ?? keyText(key)),
    );
  }

  /** An option chosen with one value: commits it and closes. */
  function pickOne(key: K, nativeEvent: Event | null): void {
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    const tab =
      nativeEvent instanceof KeyboardEvent && nativeEvent.key === "Tab";
    choice.pick(shape.fromKeys([key]), tab ? "tab" : "picker", nativeEvent);
    popup.close("picker");
  }

  /** "Select all": the options shown, or every key the source has. */
  function chooseAll(nativeEvent: Event | null): void {
    const allKeys = source?.allKeys;
    if (!pagedMore || allKeys === undefined) {
      changeKeys(
        selectAll(chosenKeys, shownOptions, limit),
        "picker",
        nativeEvent,
      );
      return;
    }
    pending.current?.cancel();
    const { signal, abort } = abortSignals();
    pending.current = { cancel: abort };
    setSelectingAll(true);
    allKeys({ text: currentQuery(), filters: filters as F }, signal).then(
      (found) => {
        if (signal.aborted) {
          return;
        }
        pending.current = null;
        setSelectingAll(false);
        const held = shape.keys(controller.getState().value);
        const missing = found.filter((key) => !hasKey(held, key));
        if (missing.length === 0) {
          changeKeys(removeKeys(held, found), "picker", null);
        } else if (limit === null || held.length + missing.length <= limit) {
          changeKeys(addKeys(held, missing), "picker", null);
        }
      },
      () => {
        if (!signal.aborted) {
          pending.current = null;
          setSelectingAll(false);
        }
      },
    );
  }

  /** An option the app made from the search text: known from now on, and chosen. */
  function adopt(option: O, nativeEvent: Event | null): void {
    sourceController.getCache().addOptions([option]);
    if (!multiple) {
      pickOne(option.value, nativeEvent);
      return;
    }
    const held = shape.keys(controller.getState().value);
    changeKeys(addKeys(held, [option.value], limit), "picker", nativeEvent);
    if (searchable) {
      setTyped("", "picker", nativeEvent);
    }
  }

  function create(text: string, nativeEvent: Event): void {
    if (onCreate === undefined || creation.kind === "waiting") {
      return;
    }
    const answer = onCreate({ text, nativeEvent });
    if (!isThenable(answer)) {
      if (answer !== null) {
        adopt(answer, nativeEvent);
      }
      return;
    }
    let cancelled = false;
    pending.current?.cancel();
    pending.current = {
      cancel: () => {
        cancelled = true;
      },
    };
    setCreation({ kind: "waiting", text });
    answer.then(
      (option) => {
        if (cancelled) {
          return;
        }
        pending.current = null;
        setCreation(NOT_CREATING);
        if (option !== null) {
          adopt(option, null);
        }
      },
      () => {
        if (!cancelled) {
          pending.current = null;
          setCreation({ kind: "failed", text });
        }
      },
    );
  }

  function onChoose(
    row: number,
    picked: ListboxChoice,
    nativeEvent: Event,
  ): void {
    const shown = rows[row];
    if (shown === undefined || shown.kind === "header") {
      return;
    }
    if (shown.kind === "action") {
      const { action } = shown;
      if (describeAction(action).disabled) {
        return;
      }
      switch (action.kind) {
        case "selectAll":
          chooseAll(nativeEvent);
          return;
        case "create":
          create(action.text, nativeEvent);
          return;
        case "retry":
          sourceController.retry();
          return;
      }
    }
    const { option } = shown;
    if (!multiple) {
      if (!isDisabled(option)) {
        pickOne(option.value, nativeEvent);
      }
      return;
    }
    switch (picked.kind) {
      case "all":
        chooseAll(nativeEvent);
        return;
      case "range":
        changeKeys(
          addKeys(chosenKeys, rangeKeys(rows, picked.anchor, row), limit),
          "picker",
          nativeEvent,
        );
        return;
      case "one":
      case "toggle":
        if (!isDisabled(option)) {
          changeKeys(
            toggleKey(chosenKeys, option.value, limit),
            "picker",
            nativeEvent,
          );
        }
    }
  }

  const chips = useMemo(
    (): readonly Chip[] =>
      !multiple || renderValue !== undefined
        ? []
        : chosenKeys.map((key) => {
            const status = lookupOf(key);
            const option = optionOf(key);
            return {
              id: keyText(key),
              label:
                status === "resolving"
                  ? `${strings.loading}…`
                  : (option?.label ?? keyText(key)),
              lookup: status,
              removable: option?.disabled !== true,
            };
          }),
    [multiple, renderValue, chosenKeys, lookupOf, optionOf, strings],
  );
  const resolving = chosenKeys.some((key) => lookupOf(key) === "resolving");

  function removeChip(chip: Chip, nativeEvent: Event): void {
    const key = chosenKeys.find((held) => keyText(held) === chip.id);
    if (key !== undefined) {
      removeKey(key, nativeEvent);
    }
  }

  const [root, setRoot] = useState<HTMLDivElement | null>(null);

  function comboboxOptions(): ComboboxOptions {
    return {
      listbox: shownListbox,
      panel: shownListbox?.element.parentElement ?? null,
      editable: searchable,
      multiple,
      drivesField: !searchText,
      isInside: (element) =>
        element.closest(".gridkit-forms-chips") !== null &&
        root?.contains(element) === true,
      // A search box chooses on Tab only once something was typed.
      tabChooses: !customValue && (!searchable || query !== ""),
      readOnly: !interactive,
      onOpenRequest: (reason, nativeEvent) => {
        opening.current = {
          reason,
          key: nativeEvent instanceof KeyboardEvent ? nativeEvent.key : null,
          altKey: nativeEvent instanceof KeyboardEvent && nativeEvent.altKey,
        };
        popup.open(reason);
      },
      onCloseRequest: (reason, nativeEvent) => {
        // Alt+↑ chooses the active option as it closes a one-value list.
        if (
          !multiple &&
          nativeEvent instanceof KeyboardEvent &&
          nativeEvent.altKey &&
          nativeEvent.key === "ArrowUp"
        ) {
          shownListbox?.chooseActive(nativeEvent);
        }
        popup.close(reason);
      },
      onChipKey:
        chips.length > 0 && interactive
          ? (key, nativeEvent) => {
              if (key === "previous") {
                chipList.current?.focusLast();
                return;
              }
              const last = chips.findLast((chip) => chip.removable);
              if (last !== undefined) {
                removeChip(last, nativeEvent);
              }
            }
          : undefined,
    };
  }

  // The typed query of a search box holding only a query, heard before
  // the combobox hears the same input open the list.
  const latestSetTyped = useRef(setTyped);
  useLayoutEffect(() => {
    latestSetTyped.current = setTyped;
  });
  useLayoutEffect(() => {
    if (searchText || !(control instanceof HTMLInputElement)) {
      return undefined;
    }
    queryInput.current = control;
    const events = new AbortController();
    const read = (event: Event): void => {
      if (event instanceof InputEvent && event.isComposing) {
        return;
      }
      latestSetTyped.current(control.value, changeSourceOf(event), event);
    };
    control.addEventListener("input", read, { signal: events.signal });
    control.addEventListener("compositionend", read, { signal: events.signal });
    return () => {
      events.abort();
      queryInput.current = null;
    };
  }, [searchText, control]);

  // Attached once per control; every render's options reach it after.
  const latestComboboxOptions = useRef(comboboxOptions);
  useLayoutEffect(() => {
    latestComboboxOptions.current = comboboxOptions;
  });
  useLayoutEffect(() => {
    if (control === null || display) {
      return undefined;
    }
    const attached = attachCombobox(
      control,
      controller,
      latestComboboxOptions.current(),
    );
    combobox.current = attached;
    return () => {
      attached.detach();
      combobox.current = null;
    };
  }, [control, controller, display]);
  useLayoutEffect(() => {
    combobox.current?.setOptions(comboboxOptions());
  });

  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const created = createChoiceAnnouncer(root, { messages: strings });
    announcer.current = created;
    return () => {
      announcer.current = null;
      created.destroy();
    };
  }, [root, strings]);

  // Changes made from code end the search too.
  useLayoutEffect(() => {
    reportQuery("api", null);
  });

  useImperativeHandle(
    handleRef,
    () => ({
      element: control,
      focus: (focusOptions) => {
        control?.focus(focusOptions);
      },
      blur: () => {
        control?.blur();
      },
      getValue: () => controller.getState().value,
      getText: controller.getText,
      setValue: controller.setValue,
      reset: controller.reset,
      revealMessages: controller.reveal,
      open: () => {
        control?.focus();
        openPopup("button");
      },
      close: () => {
        closePopup("button");
      },
      reload: () => {
        sourceController.invalidate();
      },
    }),
    [control, controller, openPopup, closePopup, sourceController],
  );

  const rootClass = classNames(
    "gridkit-forms-select",
    multiple && "is-multiple",
    searchable && "is-searchable",
    open && "is-open",
    value === null && "is-empty",
    display && "is-display",
    densityClass(resolvedDensity),
    className,
  );

  if (display) {
    return (
      <div className={rootClass} style={style}>
        <DisplayValue text={choice.text} emptyText={strings.emptyValue} />
        {choice.hiddenInputs}
      </div>
    );
  }

  const describedBy = joinIds(
    hasNode(prefix) && prefixId,
    hasNode(suffix) && suffixId,
    choice.describedBy,
    ownMessagesId,
    ariaDescribedBy,
  );
  const sharedProps = {
    id: controlId,
    className: "gridkit-forms-select-control",
    role: "combobox",
    // The markup's starting point, before the combobox attaches and keeps
    // it current; React never writes it again.
    "aria-expanded": false,
    disabled: choice.disabled,
    autoFocus,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": describedBy,
    "aria-required": choice.required || undefined,
    "aria-invalid": choice.invalid || undefined,
    "aria-busy": loading || resolving || undefined,
  } as const;

  // Safari does not focus a button that is pressed, and moves focus out of
  // it instead; the list's keys and the field's commit on leaving both need
  // focus in the control.
  function focusOnPress(event: ReactMouseEvent<HTMLButtonElement>): void {
    if (event.button === 0) {
      event.preventDefault();
      event.currentTarget.focus();
    }
  }

  /** A press on the box beside the control (the chevron, the chips' gaps): as a press on it. */
  function pressBox(event: ReactMouseEvent): void {
    if (event.button !== 0 || choice.disabled) {
      return;
    }
    event.preventDefault();
    control?.focus();
    if (interactive && (!searchable || !open)) {
      popup.toggle();
    }
  }

  function clearValue(nativeEvent: Event): void {
    const kept = clearKeys(
      chosenKeys,
      (key) => optionOf(key)?.disabled === true,
    );
    choice.clear(nativeEvent, kept === null ? null : shape.fromKeys(kept));
  }

  function onControlKeyDown(event: ReactKeyboardEvent): void {
    if (
      event.key === "Delete" &&
      !searchable &&
      clearable &&
      interactive &&
      !open &&
      chosenKeys.length > 0
    ) {
      event.preventDefault();
      clearValue(event.nativeEvent);
    }
    // Free text read by the pipeline's Enter: the list closes on it.
    if (event.key === "Enter" && customValue && open && active === null) {
      popup.close("picker");
    }
  }

  const chosen = chosenKeys.map((key) => optionOf(key));
  const firstKey = chosenKeys[0];
  let shownValue: ReactNode;
  if (firstKey === undefined) {
    shownValue = (
      <span className="gridkit-forms-select-placeholder">{placeholder}</span>
    );
  } else if (multiple && renderValue === undefined) {
    // The chips beside it show the value; a combobox holds no buttons.
    shownValue = <span className="gridkit-forms-sr-only">{choice.text}</span>;
  } else if (
    renderValue !== undefined &&
    chosen.every((option) => option !== null)
  ) {
    shownValue = (
      <span className="gridkit-forms-select-value">{renderValue(chosen)}</span>
    );
  } else {
    const status = lookupOf(firstKey);
    shownValue = (
      <span
        className={classNames(
          "gridkit-forms-select-value",
          status !== "known" && `is-${status}`,
        )}
      >
        {status === "resolving"
          ? `${strings.loading}…`
          : (chosen[0]?.label ?? keyText(firstKey))}
      </span>
    );
  }

  const controlElement = searchable ? (
    <input
      {...sharedProps}
      ref={setControl}
      type="text"
      aria-autocomplete="list"
      autoComplete="off"
      readOnly={choice.readOnly}
      placeholder={chips.length > 0 ? undefined : placeholder}
      defaultValue={searchText ? choice.text : ""}
      onKeyDown={onControlKeyDown}
    />
  ) : (
    <button
      {...sharedProps}
      ref={setControl}
      type="button"
      aria-haspopup="listbox"
      aria-readonly={choice.readOnly || undefined}
      onKeyDown={onControlKeyDown}
      onMouseDown={focusOnPress}
    >
      {shownValue}
    </button>
  );

  const minLength = sourced ? (source?.minQueryLength ?? 0) : 0;
  let status: Status | null = null;
  if (sourced && query.trim().length < minLength) {
    status = { kind: "hint", text: strings.typeMore(minLength) };
  } else if (failed) {
    status = { kind: "error", text: strings.optionsFailed };
  } else if (creation.kind === "failed") {
    status = { kind: "error", text: strings.createFailed(creation.text) };
  } else if (sourceState.kind === "waiting" || sourceState.kind === "loading") {
    status = { kind: "loading", text: `${strings.loading}…` };
  } else if (optionCount === 0 && createText === null) {
    status = {
      kind: "empty",
      text: query === "" ? strings.noOptions : strings.noMatches(query),
    };
  }
  const busy = sourceState.kind === "waiting" || sourceState.kind === "loading";
  const stale = (busy || failed) && loaded !== null;

  return (
    <div
      ref={setRoot}
      className={rootClass}
      style={style}
      onFocus={() => {
        setFocusWithin(true);
      }}
      onBlur={(event) => {
        const to = event.relatedTarget;
        if (to instanceof Node && event.currentTarget.contains(to)) {
          return;
        }
        setFocusWithin(false);
        // Leaving from a chip: the combobox did not see focus go.
        if (
          event.target instanceof Element &&
          event.target.closest(".gridkit-forms-chips") !== null
        ) {
          controller.blur(event.nativeEvent);
        }
      }}
    >
      <ControlBox
        boxRef={popup.setAnchor}
        severity={choice.severity}
        disabled={choice.disabled}
        readOnly={choice.readOnly}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        clear={
          clearable && interactive && chosenKeys.length > 0
            ? {
                label: strings.clear,
                onClear: (event) => {
                  clearValue(event.nativeEvent);
                },
              }
            : null
        }
        end={
          searchable ? (
            <button
              type="button"
              className={classNames(
                "gridkit-forms-choice-button",
                open && "is-open",
              )}
              tabIndex={-1}
              aria-label={strings.showOptions}
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              disabled={!interactive}
              onMouseDown={keepFocus}
              onClick={() => {
                control?.focus();
                popup.toggle();
              }}
            >
              <ChevronDownIcon />
            </button>
          ) : (
            // After the clear button, as a search box's chevron is; the
            // control is the button, so this only passes a press to it.
            <span
              className="gridkit-forms-select-chevron"
              aria-hidden="true"
              onMouseDown={pressBox}
            >
              <ChevronDownIcon />
            </span>
          )
        }
      >
        {chips.length > 0 && (
          <ChipList
            chips={chips}
            collapsed={!focusWithin}
            maxChips={maxChips}
            readOnly={!interactive}
            strings={strings}
            onRemove={removeChip}
            onExit={() => {
              control?.focus();
            }}
            onPress={pressBox}
            handle={chipList}
          />
        )}
        {controlElement}
      </ControlBox>
      {!searchText && (
        <input
          ref={setCarrier}
          className="gridkit-forms-sr-only"
          data-gridkit-forms-validity=""
          tabIndex={-1}
          aria-hidden="true"
          disabled={choice.disabled}
          readOnly={choice.readOnly}
        />
      )}
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
      <ChoicePopup
        picker={popup}
        className={classNames(
          "gridkit-forms-select-popup",
          densityClass(resolvedDensity),
        )}
      >
        <OptionList
          id={listId}
          rows={rows}
          matches={matches}
          query={query}
          isSelected={isSelected}
          isDisabled={isDisabled}
          describeAction={describeAction}
          multiple={multiple}
          stale={stale}
          busy={busy}
          setSize={
            sourced ? (loaded?.total ?? (pagedMore ? -1 : optionCount)) : null
          }
          onNearEnd={
            pagedMore
              ? () => {
                  sourceController.loadMore();
                }
              : undefined
          }
          active={active}
          columns={columns}
          renderOption={renderOption}
          virtualize={windowed}
          locale={locale}
          disabledOptions={disabledOptions}
          typeahead={!searchable}
          aria-label={choice.fieldLabelId === undefined ? ariaLabel : undefined}
          aria-labelledby={choice.fieldLabelId ?? ariaLabelledBy}
          onListbox={setListbox}
          onActiveChange={onActiveChange}
          onChoose={onChoose}
        />
        {status !== null && (
          <div
            className={classNames(
              "gridkit-forms-choice-status",
              `is-${status.kind}`,
            )}
            aria-hidden="true"
          >
            {status.text}
          </div>
        )}
        {atLimit && (
          <div
            className="gridkit-forms-choice-status is-hint"
            aria-hidden="true"
          >
            {strings.maxChoicesReached(limit)}
          </div>
        )}
      </ChoicePopup>
    </div>
  );
}

/** A validator of keys run on a select's value, whatever its shape. */
function countRule<K extends OptionKey, T, V, D extends object>(
  rule: Validator<readonly K[]>,
  shape: SelectShape<K, T, V, D>,
): Validator<V> {
  return (value, context) => rule(toKeyList(shape.keys(value)), context);
}

function SingleSelect<K extends OptionKey, T, F>(
  props: SingleSelectProps<K, T, F>,
) {
  const [shape] = useState(singleShape<K, T>);
  return <SelectControl {...props} shape={shape} />;
}

function MultipleSelect<K extends OptionKey, T, F>(
  props: MultipleSelectProps<K, T, F>,
) {
  const [shape] = useState(multipleShape<K, T>);
  return <SelectControl {...props} shape={shape} />;
}

/**
 * A choice from a list of options: a button-like control that opens the
 * list, or with `searchable` a text box that filters it as it is typed in.
 * Its value is the chosen option's key (`option.value`), `null` when
 * nothing is chosen; with `multiple`, the chosen keys in the order chosen,
 * shown as chips. Options can sit in groups, show a description or extra
 * columns, or be drawn by `renderOption`; long lists draw only the options
 * in view, and a `source` loads them page by page from a server. It
 * follows the WAI-ARIA combobox, with focus kept in the control, and takes
 * every shared input prop: display mode, `readOnly`, `disabled`, messages
 * with their severity, density and the events of `@gridkitjs/forms`,
 * whose details carry the chosen options.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function Select<K extends OptionKey, T = unknown, F = undefined>(
  props: SelectProps<K, T, F>,
) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      {props.multiple === true ? (
        <MultipleSelect {...props} />
      ) : (
        <SingleSelect {...props} />
      )}
    </InputFrame>
  );
}

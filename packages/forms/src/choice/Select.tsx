import {
  createOptionIndex,
  DEFAULT_MATCH_FIELDS,
  findDuplicateKeys,
  flattenOptions,
  keyText,
  moveActive,
  parsed,
  requiredChoiceRule,
  sameKey,
  singleChoiceDetails,
  type ChangeSource,
  type ChoiceOption,
  type DisabledOptions,
  type HighlightChangeEvent,
  type MatchMode,
  type NavigableRow,
  type OptionKey,
  type OptionMatch,
  type OptionMatcher,
  type OptionRow,
  type PopupCloseReason,
  type PopupOpenChange,
  type PopupOpenReason,
  type QueryChangeEvent,
  type SingleChoiceDetails,
} from "@gridkitjs/forms-core";
import {
  attachCombobox,
  createChoiceAnnouncer,
  type AttachedCombobox,
  type AttachedListbox,
  type ChoiceAnnouncer,
  type ComboboxOptions,
  type ListboxActivation,
} from "@gridkitjs/forms-dom";
import {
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
import { ChoicePopup } from "./ChoicePopup";
import { OptionList, type OptionColumn, type OptionState } from "./OptionList";
import { queryOf, useChoiceField, type ChoiceKind } from "./useChoiceField";

/** What a choice input does from code, besides what every input does. */
export interface ChoiceHandle<V> extends InputHandle<V> {
  /** Opens the popup, focusing the control first. */
  open(): void;
  close(): void;
}

/** The props every `Select` takes, whatever its value. */
export interface SelectCommonProps<K extends OptionKey, T> {
  /** The options, in the order they are listed; `group` draws them under headers. */
  readonly options?: readonly ChoiceOption<K, T>[] | undefined;
  /** How the search text matches: a mode, or a matcher of your own. Default `"contains"`. */
  readonly match?: MatchMode | OptionMatcher<ChoiceOption<K, T>> | undefined;
  /** What the search text is matched against: `"label"`, `"description"`, `"keywords"`, column ids. Default label and keywords. */
  readonly matchFields?: readonly string[] | undefined;
  /** Draws an option's content your way; the tick stays the select's. */
  readonly renderOption?:
    ((option: ChoiceOption<K, T>, state: OptionState) => ReactNode) | undefined;
  /** Draws only the options in view. Default: above 100 rows. */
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
  /** A select-only control's content: the chosen options drawn your way. */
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
  /** The focusable control: the `<button>`, or the `<input>` when searchable. */
  readonly ref?: Ref<HTMLElement> | undefined;
}

/** A `Select` holding one key, `null` when nothing is chosen. */
export interface SingleSelectProps<K extends OptionKey, T = unknown>
  extends
    SelectCommonProps<K, T>,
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
  readonly handleRef?: Ref<ChoiceHandle<K>> | undefined;
}

export type SelectProps<K extends OptionKey, T = unknown> = SingleSelectProps<
  K,
  T
>;

/** Above this many rows, a list draws only the rows in view. */
const VIRTUALIZE_ABOVE = 100;

/** What asked for the popup, for where its active option starts. */
interface Opening {
  readonly reason: PopupOpenReason;
  readonly key: string | null;
  readonly altKey: boolean;
}

/** The option a value's key stands for, among `options`: the first that holds it. */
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
): NavigableRow[] {
  return rows.map((row) => ({
    kind: row.kind,
    disabled: row.kind === "option" && row.option.disabled === true,
  }));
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
  disabledOptions: DisabledOptions,
): number | null {
  const first = (): number | null =>
    moveActive(rows, null, { kind: "first" }, disabledOptions);
  const last = (): number | null =>
    moveActive(rows, null, { kind: "last" }, disabledOptions);
  if (opening.reason === "typing") {
    return searchable && query !== "" ? first() : null;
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

function SelectControl<K extends OptionKey, T>({
  options = [],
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
}: SingleSelectProps<K, T>) {
  type O = ChoiceOption<K, T>;
  const settings = useFormSettings();
  const field = useFieldContext();
  const needsValue = required === true || field?.required === true;

  const optionOf = useMemo(() => optionFinder(options), [options]);
  useEffect(() => {
    const duplicates = findDuplicateKeys(options);
    if (duplicates.length > 0) {
      warnOnce(
        `select-duplicates:${duplicates.join(",")}`,
        `Select was given more than one option with the key ${duplicates.map((key) => `"${key}"`).join(", ")}; the first gives the label.`,
      );
    }
  }, [options]);

  const latestQueryHandler = useRef(onQueryChange);
  const lastQuery = useRef("");

  const kind = useMemo<ChoiceKind<K, SingleChoiceDetails<O>>>(
    () => ({
      defaultFormat: (value) =>
        value === null ? "" : (optionOf(value)?.label ?? keyText(value)),
      // Only a pick changes the value: typed text is a search.
      defaultParse: (_text, current) => parsed(current),
      details: (current, previous) =>
        singleChoiceDetails(
          current.value,
          previous.value,
          optionOf,
          queryOf(current),
        ),
      submitted: (value) => [value === null ? "" : keyText(value)],
    }),
    [optionOf],
  );
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredChoiceRule<K>()] : []),
      ...validatorsOf(validate),
    ],
    [needsValue, validate],
  );
  const choice = useChoiceField(
    {
      ...props,
      required,
      validators,
      onInput: (event) => {
        onInput?.(event);
        reportQuery(event.source, event.nativeEvent);
      },
    },
    kind,
    searchable,
    ref,
  );
  const {
    controller,
    state,
    control,
    strings,
    locale,
    setControl,
    setCarrier,
  } = choice;

  /** Tells `onQueryChange` the search text, when it changed since it last heard. */
  function reportQuery(source: ChangeSource, nativeEvent: Event | null): void {
    const query = queryOf(controller.getState());
    const previousQuery = lastQuery.current;
    if (query === previousQuery) {
      return;
    }
    lastQuery.current = query;
    latestQueryHandler.current?.({ query, previousQuery, source, nativeEvent });
  }
  useLayoutEffect(() => {
    latestQueryHandler.current = onQueryChange;
  });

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
  const opening = useRef<Opening | null>(null);
  const activatedQuery = useRef("");
  const highlighted = useRef<O | null>(null);
  const combobox = useRef<AttachedCombobox | null>(null);
  const announcer = useRef<ChoiceAnnouncer | null>(null);

  /** What closing does besides closing: drops the search text and the list. */
  function afterClose(reason: PopupCloseReason): void {
    setListbox(null);
    setActive(null);
    highlighted.current = null;
    announcer.current?.cancel();
    combobox.current?.setOptions({
      ...comboboxOptions(),
      listbox: null,
      panel: null,
    });
    const current = controller.getState();
    if (queryOf(current) !== "") {
      controller.change(current.value, {
        source: "revert",
        nativeEvent: null,
        input: null,
      });
    }
    reportQuery(reason === "picker" ? "picker" : "revert", null);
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
      }
      onOpenChange?.(change);
      if (!change.open) {
        afterClose(change.reason);
      }
    },
  });
  const { open: openPopup, close: closePopup } = popup;
  const open = popup.state.kind === "open";
  const shownListbox = open ? listbox : null;

  const allRowCount = useMemo(() => flattenOptions(options).length, [options]);
  const windowed = virtualize ?? allRowCount > VIRTUALIZE_ABOVE;
  const index = useMemo(
    () => createOptionIndex(options, matchFields, locale),
    [options, matchFields, locale],
  );
  const query = searchable ? choice.query : "";
  const { shownOptions, matches } = useMemo(() => {
    const found = new Map<O, OptionMatch>();
    if (query.trim() === "") {
      return { shownOptions: options, matches: found };
    }
    const hits =
      typeof match === "function"
        ? index.search(query, "contains", match)
        : index.search(query, match);
    for (const hit of hits) {
      found.set(hit.option, hit.match);
    }
    return { shownOptions: hits.map((hit) => hit.option), matches: found };
  }, [index, options, query, match]);
  const rows = useMemo(() => flattenOptions(shownOptions), [shownOptions]);
  const navigableRows = useMemo(() => navigable(rows), [rows]);
  const optionCount = shownOptions.length;
  const { value } = state;
  const chosenRow = useMemo(() => {
    if (value === null) {
      return null;
    }
    const found = rows.findIndex(
      (row) => row.kind === "option" && sameKey(row.option.value, value),
    );
    return found === -1 ? null : found;
  }, [rows, value]);

  // As the popup opens, and then as the search text changes.
  useLayoutEffect(() => {
    if (shownListbox === null) {
      return;
    }
    const opened = opening.current;
    if (opened !== null) {
      opening.current = null;
      activatedQuery.current = query;
      shownListbox.activate(
        openingRow(
          opened,
          searchable,
          navigableRows,
          chosenRow,
          query,
          disabledOptions,
        ),
        opened.reason === "typing" ? "typing" : "open",
      );
    } else if (query !== activatedQuery.current) {
      activatedQuery.current = query;
      shownListbox.activate(
        query === ""
          ? null
          : moveActive(navigableRows, null, { kind: "first" }, disabledOptions),
        "typing",
      );
    } else {
      return;
    }
    if (query !== "") {
      announcer.current?.results(query, optionCount);
    }
  }, [
    shownListbox,
    query,
    searchable,
    navigableRows,
    chosenRow,
    disabledOptions,
    optionCount,
  ]);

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

  function onChoose(row: number, nativeEvent: Event): void {
    const shown = rows[row];
    if (shown?.kind !== "option" || shown.option.disabled === true) {
      return;
    }
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    const tab =
      nativeEvent instanceof KeyboardEvent && nativeEvent.key === "Tab";
    choice.pick(shown.option.value, tab ? "tab" : "picker", nativeEvent);
    popup.close("picker");
  }

  function comboboxOptions(): ComboboxOptions {
    return {
      listbox: shownListbox,
      panel: shownListbox?.element.parentElement ?? null,
      editable: searchable,
      multiple: false,
      // A search box chooses on Tab only once something was typed.
      tabChooses: !searchable || query !== "",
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
        // Alt+↑ chooses the active option as it closes the list.
        if (
          nativeEvent instanceof KeyboardEvent &&
          nativeEvent.altKey &&
          nativeEvent.key === "ArrowUp"
        ) {
          shownListbox?.chooseActive(nativeEvent);
        }
        popup.close(reason);
      },
    };
  }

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

  const [root, setRoot] = useState<HTMLDivElement | null>(null);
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
    }),
    [control, controller, openPopup, closePopup],
  );

  const chosen = value === null ? null : (optionOf(value) ?? null);
  const rootClass = classNames(
    "gridkit-forms-select",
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
    "aria-busy": loading || undefined,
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

  function onButtonKeyDown(event: ReactKeyboardEvent): void {
    if (
      event.key === "Delete" &&
      clearable &&
      interactive &&
      !open &&
      controller.getState().value !== null
    ) {
      event.preventDefault();
      choice.clear(event.nativeEvent);
    }
  }

  const controlElement = searchable ? (
    <input
      {...sharedProps}
      ref={setControl}
      type="text"
      aria-autocomplete="list"
      autoComplete="off"
      readOnly={choice.readOnly}
      placeholder={placeholder}
      defaultValue={choice.text}
    />
  ) : (
    <button
      {...sharedProps}
      ref={setControl}
      type="button"
      aria-haspopup="listbox"
      aria-readonly={choice.readOnly || undefined}
      onKeyDown={onButtonKeyDown}
      onMouseDown={focusOnPress}
    >
      {chosen === null && value !== null ? (
        <span className="gridkit-forms-select-value">{keyText(value)}</span>
      ) : chosen !== null ? (
        <span className="gridkit-forms-select-value">
          {renderValue === undefined ? chosen.label : renderValue([chosen])}
        </span>
      ) : (
        <span className="gridkit-forms-select-placeholder">{placeholder}</span>
      )}
    </button>
  );

  return (
    <div ref={setRoot} className={rootClass} style={style}>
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
          clearable && interactive && value !== null
            ? {
                label: strings.clear,
                onClear: (event) => {
                  choice.clear(event.nativeEvent);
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
              onMouseDown={(event) => {
                if (event.button !== 0 || choice.disabled) {
                  return;
                }
                event.preventDefault();
                control?.focus();
                if (interactive) {
                  popup.toggle();
                }
              }}
            >
              <ChevronDownIcon />
            </span>
          )
        }
      >
        {controlElement}
      </ControlBox>
      {!searchable && (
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
          isSelected={(option) =>
            value !== null && sameKey(option.value, value)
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
          onChoose={(row, _choice, nativeEvent) => {
            onChoose(row, nativeEvent);
          }}
        />
        {optionCount === 0 && (
          <div
            className="gridkit-forms-choice-status is-empty"
            aria-hidden="true"
          >
            {query === "" ? strings.noOptions : strings.noMatches(query)}
          </div>
        )}
      </ChoicePopup>
    </div>
  );
}

/**
 * A choice from a list of options: a button-like control that opens the
 * list, or with `searchable` a text box that filters it as it is typed in.
 * Its value is the chosen option's key (`option.value`), `null` when
 * nothing is chosen. Options can sit in groups, show a description or
 * extra columns, or be drawn by `renderOption`; long lists draw only the
 * options in view. It follows the WAI-ARIA combobox, with focus kept in the
 * control, and takes every shared input prop: display mode, `readOnly`,
 * `disabled`, messages with their severity, density and the events of
 * `@gridkitjs/forms`, whose details carry the chosen option.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function Select<K extends OptionKey, T = unknown>(
  props: SelectProps<K, T>,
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
      <SelectControl {...props} />
    </InputFrame>
  );
}

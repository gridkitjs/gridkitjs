import {
  DEFAULT_MATCH_FIELDS,
  type AutocompleteDetails,
  type ChoiceOption,
  type OptionKey,
  type PopupOpenChange,
} from "@gridkitjs/forms-core";
import type { ListboxChoice } from "@gridkitjs/forms-dom";
import {
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  densityClass,
  hasNode,
  InputFrame,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import type { InputBaseProps } from "../text/textInputProps";
import type { FieldInputProps } from "../useFieldInput";
import { ChoiceBox } from "./ChoiceBox";
import { ChoiceListPopup } from "./ChoiceListPopup";
import { completionFor } from "./inlineCompletion";
import { NO_OPTIONS } from "./selectModel";
import type { ChoiceHandle, OptionsProps } from "./selectProps";
import { useAutocompleteField } from "./useAutocompleteField";
import { useChoiceHandle, useChoicePopup } from "./useChoicePopup";
import { useChoiceAnnouncer, useChoiceCombobox } from "./useCombobox";
import { useOptionsByLabel } from "./useCreateOption";
import { useListActivation } from "./useListActivation";
import { chooseRow, useOptionRows } from "./useOptionRows";

/** The props of an `Autocomplete`, whose value is its text. */
export interface AutocompleteProps<
  K extends OptionKey = string,
  T = unknown,
  F = undefined,
>
  extends
    OptionsProps<K, T, F>,
    Omit<
      InputBaseProps<
        string,
        HTMLInputElement,
        AutocompleteDetails<ChoiceOption<K, T>>
      >,
      "ref" | "handleRef"
    >,
    Pick<
      FieldInputProps<
        string,
        HTMLInputElement,
        AutocompleteDetails<ChoiceOption<K, T>>
      >,
      "onBeforeInput"
    > {
  /** Shown while the box is empty. Never a label. */
  readonly placeholder?: string | undefined;
  /** Inside the box, at the inline start. Read with the control. */
  readonly prefix?: ReactNode;
  /** Inside the box, at the inline end. Read with the control. */
  readonly suffix?: ReactNode;
  /** A button in the box that empties the field, shown while it has text. */
  readonly clearable?: boolean | undefined;
  /**
   * Writes the rest of the first suggestion that starts with the typed
   * text after it, selected, so typing on replaces it. Default `false`.
   */
  readonly inlineComplete?: boolean | undefined;
  /** The on-screen keyboard to show. */
  readonly inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  /** The label of the on-screen keyboard's Enter key. */
  readonly enterKeyHint?: HTMLAttributes<HTMLInputElement>["enterKeyHint"];
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The `<input>`. */
  readonly ref?: Ref<HTMLInputElement> | undefined;
  readonly handleRef?: Ref<ChoiceHandle<string>> | undefined;
}

const NO_CHIPS: readonly never[] = [];

// Touch keyboards suggest words of their own, which a completion would
// fight with.
function coarsePointer(): boolean {
  return (
    typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches
  );
}

function AutocompleteControl<K extends OptionKey, T, F>({
  options = NO_OPTIONS,
  source,
  filters,
  cache,
  match = "contains",
  matchFields = DEFAULT_MATCH_FIELDS,
  renderOption,
  virtualize,
  disabledOptions = "skip",
  placeholder,
  prefix,
  suffix,
  clearable = false,
  inlineComplete = false,
  inputMode,
  enterKeyHint,
  onOpenChange,
  onQueryChange,
  onHighlightChange,
  onLoadError,
  ref,
  handleRef,
  validate,
  loading = false,
  density,
  autoFocus,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: AutocompleteProps<K, T, F>) {
  type O = ChoiceOption<K, T>;
  const settings = useFormSettings();
  const field = useAutocompleteField<K, T, F>({
    field: props,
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
    onQuery: (query, changeSource) => {
      // Typing asks the source for the query while the list shows.
      if (list.isOpen()) {
        catalog.searched(query, changeSource);
      }
    },
  });
  const { choice, catalog, typing, query, current, chosenKeys, locale } = field;
  const { controller: sourceController, sourced, listed } = catalog;
  // An autocomplete creates nothing, so no label stops a creation.
  const noLabels = useOptionsByLabel(listed, locale, false);
  const { typedText, complete, written } = typing;
  const { controller, state, control, strings, controlId, setControl } = choice;
  const input = control instanceof HTMLInputElement ? control : null;

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const listId = `${controlId}-list`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );

  const list = useChoicePopup<O>({
    enabled: interactive,
    onOpenChange,
    onHighlightChange,
    onOpening: (reason) => {
      activation.opened(reason);
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", current());
    },
    onClosed: () => {
      announcer()?.cancel();
      sourceController.close();
      dropList();
    },
  });
  const { popup, open, listbox: shownListbox, active } = list;

  const { value } = state;

  const optionRows = useOptionRows<K, T>({
    listed,
    query,
    match,
    matchFields,
    locale,
    sourced,
    chosenKeys,
    limit: null,
    byLabel: noLabels,
    canCreate: false,
    selectAll: null,
    retry: catalog.failed,
    strings,
    selectingAll: false,
    creating: false,
  });
  const { rows, shownOptions, isDisabled } = optionRows;
  const settled = !sourced
    ? query
    : catalog.state.kind === "loaded"
      ? catalog.state.query.text
      : null;

  const activation = useListActivation({
    listbox: shownListbox,
    settled,
    searchable: true,
    rows: optionRows.navigableRows,
    chosenRow: optionRows.chosenRow,
    typingHighlights: false,
    disabledOptions,
    resultCount: shownOptions.length,
    announcer,
  });

  // A completion removed (Backspace, Delete) takes its option's highlight
  // with it, so Enter commits the text as typed.
  const hadCompletion = useRef(false);
  useLayoutEffect(() => {
    if (written !== null) {
      hadCompletion.current = true;
    } else if (hadCompletion.current) {
      hadCompletion.current = false;
      shownListbox?.activate(null, "typing");
    }
  }, [written, shownListbox]);

  // After the list has settled on what was just typed at the end of the
  // box, the rest of the first label it starts writes after it.
  useLayoutEffect(() => {
    if (
      !inlineComplete ||
      input === null ||
      shownListbox === null ||
      settled === null ||
      !typedText() ||
      settled !== query ||
      input.value !== query ||
      input.selectionStart !== query.length ||
      input.selectionEnd !== query.length ||
      coarsePointer()
    ) {
      return;
    }
    const completion = completionFor(rows, query, locale, isDisabled);
    complete(input, query, completion?.remainder ?? null);
    if (completion !== null) {
      shownListbox.activate(completion.row, "typing");
    }
  }, [
    inlineComplete,
    input,
    shownListbox,
    settled,
    query,
    rows,
    locale,
    isDisabled,
    typedText,
    complete,
  ]);

  function pick(option: O, nativeEvent: Event | null): void {
    choice.pick(option.label, "picker", nativeEvent);
    popup.close("picker");
  }

  function onChoose(row: number, _picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: () => undefined,
      create: () => undefined,
      retry: sourceController.retry,
      option: (option, nativeEvent) => {
        if (!isDisabled(option)) {
          pick(option, nativeEvent);
        }
      },
    });
  }

  const dropList = useChoiceCombobox({
    control,
    controller,
    enabled: !display,
    listbox: shownListbox,
    root,
    editable: true,
    multiple: false,
    drivesField: false,
    tabChooses: false,
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey: undefined,
  });

  useChoiceHandle(handleRef, control, controller, popup, sourceController);

  const rootClass = classNames(
    "gridkit-forms-autocomplete",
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

  function onKeyDown(event: ReactKeyboardEvent): void {
    // The pipeline commits the text on Enter: the list closes with it.
    if (event.key === "Enter" && open && active === null) {
      popup.close("picker");
    }
  }

  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  return (
    <div ref={setRoot} className={rootClass} style={style}>
      <ChoiceBox
        popup={popup}
        open={open}
        control={control}
        editable
        hasPopup
        interactive={interactive}
        disabled={choice.disabled}
        readOnly={choice.readOnly}
        severity={choice.severity}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        listId={listId}
        strings={strings}
        onClear={
          clearable && interactive && choice.text !== ""
            ? (nativeEvent) => {
                choice.clear(nativeEvent);
              }
            : null
        }
        chips={NO_CHIPS}
        chipsLabel={strings.chosenList}
        collapsed
        maxChips={undefined}
        onRemoveChip={() => undefined}
        chipList={null}
      >
        <input
          ref={setControl}
          id={controlId}
          className="gridkit-forms-autocomplete-control"
          role="combobox"
          // The markup's starting point, before the combobox attaches and
          // keeps it current; React never writes it again.
          aria-expanded={false}
          type="text"
          aria-autocomplete={inlineComplete ? "both" : "list"}
          autoComplete="off"
          disabled={choice.disabled}
          readOnly={choice.readOnly}
          autoFocus={autoFocus}
          inputMode={inputMode}
          enterKeyHint={enterKeyHint}
          placeholder={placeholder}
          defaultValue={choice.text}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={joinIds(
            hasNode(prefix) && prefixId,
            hasNode(suffix) && suffixId,
            choice.describedBy,
            ownMessagesId,
            ariaDescribedBy,
          )}
          aria-required={choice.required || undefined}
          aria-invalid={choice.invalid || undefined}
          aria-busy={loading || undefined}
          onKeyDown={onKeyDown}
        />
      </ChoiceBox>
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
      <ChoiceListPopup
        kind="autocomplete"
        popup={popup}
        density={resolvedDensity}
        optionRows={optionRows}
        catalog={catalog}
        minQueryLength={source?.minQueryLength ?? 0}
        creation={{ kind: "idle" }}
        limit={null}
        strings={strings}
        id={listId}
        query={query}
        multiple={false}
        active={active}
        columns={undefined}
        renderOption={renderOption}
        virtualize={virtualize}
        locale={locale}
        disabledOptions={disabledOptions}
        typeahead={false}
        aria-label={choice.fieldLabelId === undefined ? ariaLabel : undefined}
        aria-labelledby={choice.fieldLabelId ?? ariaLabelledBy}
        onListbox={list.setListbox}
        onActiveChange={list.onActiveChange}
        onChoose={onChoose}
      />
    </div>
  );
}

/**
 * A text box that suggests options as it is typed in. Its value is the
 * text, `null` when empty: a suggestion chosen writes its label, and any
 * other text stays as typed, so it suits a field whose answer may be
 * new. The suggestions come from `options` or a `source`, as a `Select`'s
 * do, and `inlineComplete` writes the rest of the first one after the
 * typed text. It follows the WAI-ARIA combobox, with focus kept in the
 * box, and takes every shared input prop: display mode, `readOnly`,
 * `disabled`, messages with their severity, density and the events of
 * `@gridkitjs/forms`, whose details carry the option the text names.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function Autocomplete<
  K extends OptionKey = string,
  T = unknown,
  F = undefined,
>(props: AutocompleteProps<K, T, F>) {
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
      <AutocompleteControl {...props} />
    </InputFrame>
  );
}

import {
  addKeys,
  clearKeys,
  DEFAULT_MATCH_FIELDS,
  type ChangeSource,
  type ChoiceOption,
  type OptionKey,
  type PopupCloseReason,
} from "@gridkitjs/forms-core";
import type { ListboxChoice } from "@gridkitjs/forms-dom";
import { useLayoutEffect, useState } from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  densityClass,
  InputFrame,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import {
  COMMITTING_CLOSES,
  multipleShape,
  NO_OPTIONS,
  selectAllScope,
  singleShape,
} from "./selectModel";
import type {
  MultipleSelectProps,
  SelectControlProps,
  SelectProps,
  SingleSelectProps,
} from "./selectProps";
import { ChoiceListPopup } from "./ChoiceListPopup";
import { SelectTrigger } from "./SelectTrigger";
import { useChoiceHandle, useChoicePopup } from "./useChoicePopup";
import { useChoiceAnnouncer, useChoiceCombobox } from "./useCombobox";
import { useCreateOption } from "./useCreateOption";
import { useListActivation } from "./useListActivation";
import { useChipsFocus, useMultipleChoice } from "./useMultipleChoice";
import { chooseRow, useOptionRows } from "./useOptionRows";
import { useSelectField } from "./useSelectField";

export type {
  ChoiceHandle,
  MultipleSelectProps,
  OptionsProps,
  SelectCommonProps,
  SelectProps,
  SingleSelectProps,
} from "./selectProps";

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
}: SelectControlProps<K, T, F, V, D>) {
  type O = ChoiceOption<K, T>;
  const { multiple } = shape;
  const settings = useFormSettings();
  const selectField = useSelectField<K, T, F, V, D>({
    field: props,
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
    creates: onCreate !== undefined,
    maxCount,
    minCount,
    validate,
    onQueryChange,
    onQuery: askSource,
  });
  const { choice, chosenKeys, catalog, search, byLabel, locale } = selectField;
  const { searchText, customValue } = selectField;
  const { controller: sourceController, sourced, listed } = catalog;
  const { pagedMore, optionOf, lookupOf } = catalog;
  const { controller, state, control, strings } = choice;
  const { query, current: currentQuery, setTyped } = search;

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const controlId = choice.controlId;
  const listId = `${controlId}-list`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const focus = useChipsFocus(controller);
  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );

  const { value } = state;
  const limit = multiple ? (maxCount ?? null) : null;

  const list = useChoicePopup<O>({
    enabled: interactive,
    onOpenChange,
    onHighlightChange,
    onOpening: (reason) => {
      activation.opened(reason);
      // Labels that failed to load are asked again.
      catalog.askAgain();
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", currentQuery());
    },
    onClosed: (reason, changed) => {
      afterClose(reason, changed);
    },
  });
  const { popup, open, listbox: shownListbox, active } = list;

  /** Typing asks the source for the search text while the list shows. */
  function askSource(query: string, source: ChangeSource): void {
    if (list.isOpen()) {
      catalog.searched(query, source);
    }
  }

  const multi = useMultipleChoice<K, T, F, V, D>({
    shape,
    controller,
    chosenKeys,
    limit,
    strings,
    showChips: multiple && renderValue === undefined,
    optionOf,
    lookupOf,
    announcer,
    isOpen: list.isOpen,
    onChangedWhileOpen: list.markChanged,
    allKeys: source?.allKeys ?? null,
    query: () => ({ text: currentQuery(), filters: filters as F }),
  });
  const { changeKeys, chips, removeChip } = multi;

  /** An option chosen with one value: commits it and closes. */
  function pickOne(key: K, nativeEvent: Event | null): void {
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    const tab =
      nativeEvent instanceof KeyboardEvent && nativeEvent.key === "Tab";
    choice.pick(shape.fromKeys([key]), tab ? "tab" : "picker", nativeEvent);
    popup.close("picker");
  }

  /** An option the app made from the search text: known from now on, and chosen. */
  const creator = useCreateOption<O>(onCreate, (option, nativeEvent) => {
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
  });

  /** What closing does besides closing: drops the search text and the list, and commits ticks. */
  function afterClose(reason: PopupCloseReason, changed: boolean): void {
    announcer()?.cancel();
    sourceController.close();
    creator.cancel();
    multi.cancelSelectAll();
    dropList();
    search.drop(reason);
    if (multiple && changed && COMMITTING_CLOSES.has(reason)) {
      controller.commit("picker", null);
    }
  }

  const optionRows = useOptionRows<K, T>({
    listed,
    query,
    match,
    matchFields,
    locale,
    sourced,
    chosenKeys,
    limit,
    byLabel,
    canCreate: onCreate !== undefined && searchable,
    selectAll: selectAllScope(
      multiple && selectAllRow,
      pagedMore,
      source?.allKeys !== undefined,
    ),
    retry: catalog.failed,
    strings,
    selectingAll: multi.selectingAll,
    creating: creator.creation.kind === "waiting",
  });
  const { rows, shownOptions, isDisabled } = optionRows;

  const activation = useListActivation({
    listbox: shownListbox,
    // What the list has settled on: its query, once a source answered it.
    settled: !sourced
      ? query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable,
    rows: optionRows.navigableRows,
    chosenRow: optionRows.chosenRow,
    typingHighlights: !customValue,
    disabledOptions,
    resultCount: shownOptions.length,
    announcer,
  });

  function onChoose(row: number, picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: (nativeEvent) => {
        multi.chooseAll(shownOptions, pagedMore, nativeEvent);
      },
      create: creator.create,
      retry: sourceController.retry,
      option: (option, nativeEvent) => {
        const disabled = isDisabled(option);
        if (multiple) {
          multi.chooseOption(
            {
              rows,
              row,
              option,
              picked,
              disabled,
              shown: shownOptions,
              pagedMore,
            },
            nativeEvent,
          );
        } else if (!disabled) {
          pickOne(option.value, nativeEvent);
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
    editable: searchable,
    multiple,
    drivesField: !searchText,
    // A search box chooses on Tab only once something was typed.
    tabChooses: !customValue && (!searchable || query !== ""),
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey: chips.length > 0 && interactive ? multi.chipKey : undefined,
  });

  // Changes made from code end the search too.
  useLayoutEffect(() => {
    search.report("api", null);
  });

  useChoiceHandle(handleRef, control, controller, popup, sourceController);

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

  function clearValue(nativeEvent: Event): void {
    const kept = clearKeys(
      chosenKeys,
      (key) => optionOf(key)?.disabled === true,
    );
    choice.clear(nativeEvent, kept === null ? null : shape.fromKeys(kept));
  }

  return (
    <div
      ref={setRoot}
      className={rootClass}
      style={style}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
    >
      <SelectTrigger
        choice={choice}
        popup={popup}
        open={open}
        active={active}
        searchable={searchable}
        searchText={searchText}
        customValue={customValue}
        interactive={interactive}
        clearable={clearable}
        onClear={clearValue}
        keys={chosenKeys}
        multiple={multiple}
        renderValue={renderValue}
        placeholder={placeholder}
        optionOf={optionOf}
        lookupOf={lookupOf}
        chips={chips}
        collapsed={!focus.focusWithin}
        maxChips={maxChips}
        onRemoveChip={removeChip}
        chipList={multi.chipList}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        suffix={suffix}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        ownMessagesId={ownMessagesId}
        listId={listId}
      />
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
      <ChoiceListPopup
        kind="select"
        popup={popup}
        density={resolvedDensity}
        optionRows={optionRows}
        catalog={catalog}
        minQueryLength={source?.minQueryLength ?? 0}
        creation={creator.creation}
        limit={limit}
        strings={strings}
        id={listId}
        query={query}
        multiple={multiple}
        active={active}
        columns={columns}
        renderOption={renderOption}
        virtualize={virtualize}
        locale={locale}
        disabledOptions={disabledOptions}
        typeahead={!searchable}
        aria-label={choice.fieldLabelId === undefined ? ariaLabel : undefined}
        aria-labelledby={choice.fieldLabelId ?? ariaLabelledBy}
        onListbox={list.setListbox}
        onActiveChange={list.onActiveChange}
        onChoose={onChoose}
      />
    </div>
  );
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

import {
  clearKeys,
  DEFAULT_MATCH_FIELDS,
  type ChangeSource,
  type OptionKey,
  type PopupCloseReason,
  type TreeOption,
} from "@gridkitjs/forms-core";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  densityClass,
  InputFrame,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import { ChoicePopup } from "./ChoicePopup";
import { ChoiceStatus, choiceStatus } from "./ChoiceStatus";
import {
  COMMITTING_CLOSES,
  multipleShape,
  NO_OPTIONS,
  singleShape,
  VIRTUALIZE_ABOVE,
} from "./selectModel";
import { SelectTrigger } from "./SelectTrigger";
import { TreeList } from "./TreeList";
import { treeNodes, withChildren } from "./treeModel";
import type {
  MultipleTreeSelectProps,
  SingleTreeSelectProps,
  TreeSelectControlProps,
  TreeSelectProps,
} from "./treeSelectProps";
import type { Creation } from "./useCreateOption";
import { useChoiceHandle, useChoicePopup } from "./useChoicePopup";
import { useChoiceAnnouncer, useChoiceCombobox } from "./useCombobox";
import { useListActivation } from "./useListActivation";
import { useChipsFocus, useMultipleChoice } from "./useMultipleChoice";
import { useSelectField } from "./useSelectField";
import { useTreeActions, useTreeRowFacts } from "./useTreeActions";
import { useTreeChildren } from "./useTreeChildren";
import { useTreeTicks, type TreeTicks } from "./useTreeTicks";
import { ancestorsOf, useTreeIndex, useTreeView } from "./useTreeView";

export type {
  MultipleTreeSelectProps,
  SingleTreeSelectProps,
  TreeSelectCommonProps,
  TreeSelectProps,
} from "./treeSelectProps";
export type { TreeSource } from "./useTreeChildren";

const NOT_CREATING: Creation = { kind: "idle" };

function TreeSelectControl<K extends OptionKey, T, F, V, D extends object>({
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
  onOpenChange,
  onQueryChange,
  onHighlightChange,
  onLoadError,
  defaultExpanded,
  selectableParents = true,
  valueMode = "all",
  cascade = true,
  tickThroughDisabled = false,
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
}: TreeSelectControlProps<K, T, F, V, D>) {
  type O = TreeOption<K, T>;
  const { multiple } = shape;
  const settings = useFormSettings();

  const children = useTreeChildren<O, F>({
    source,
    filters: filters as F,
    onLoaded: (loaded) => {
      selectField.catalog.controller.getCache().addOptions(treeNodes(loaded));
    },
  });
  const localTree = useMemo(
    () => withChildren(options, children.loaded),
    [options, children.loaded],
  );
  const localNodes = useMemo(() => treeNodes(localTree), [localTree]);
  const selectField = useSelectField<K, T, F, V, D>({
    field: props,
    ref,
    shape,
    options: localNodes,
    valueOptions,
    source,
    filters,
    cache,
    match,
    matchFields,
    onLoadError,
    searchable,
    allowCustomValue: false,
    creates: false,
    maxCount: undefined,
    minCount: undefined,
    validate,
    onQueryChange,
    onQuery: askSource,
    name: "TreeSelect",
  });
  const { choice, chosenKeys, catalog, search, locale, searchText } =
    selectField;
  const { controller: sourceController, sourced, optionOf, lookupOf } = catalog;
  const { controller, state, control, strings } = choice;
  const { query, current: currentQuery } = search;

  const tree = useMemo(
    () =>
      sourced ? withChildren<O>(catalog.listed, children.loaded) : localTree,
    [sourced, catalog.listed, children.loaded, localTree],
  );
  const { index, nodeOf } = useTreeIndex(tree);

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const controlId = choice.controlId;
  const listId = `${controlId}-tree`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const focus = useChipsFocus(controller);
  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );

  const view = useTreeView<O>({
    tree,
    query,
    match,
    matchFields,
    locale,
    sourced,
    defaultExpanded,
    loadOf: children.loadOf,
  });
  const { rows } = view;

  const list = useChoicePopup<O>({
    enabled: interactive,
    onOpenChange,
    onHighlightChange,
    onOpening: (reason) => {
      revealChosen();
      activation.opened(reason);
      catalog.askAgain();
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", currentQuery());
    },
    onClosed: afterClose,
  });
  const { popup, open } = list;

  /** Typing asks the source for the search text while the tree shows. */
  function askSource(text: string, changeSource: ChangeSource): void {
    if (list.isOpen()) {
      catalog.searched(text, changeSource);
    }
  }

  const multi = useMultipleChoice<K, T, F, V, D>({
    shape,
    controller,
    chosenKeys,
    limit: null,
    strings,
    showChips: multiple,
    optionOf,
    lookupOf,
    announcer,
    isOpen: list.isOpen,
    onChanged: list.markChanged,
    allKeys: null,
    query: () => ({ text: currentQuery(), filters: filters as F }),
    withoutKey: (held, key) => ticks.withoutKey(held, key),
  });
  const ticks: TreeTicks<K, T> = useTreeTicks<K, T>({
    index,
    multiple,
    chosenKeys,
    valueMode,
    cascade,
    throughDisabled: tickThroughDisabled,
    nodeOf,
    loadOf: children.loadOf,
    load: children.load,
    changeKeys: multi.changeKeys,
  });

  /** A node chosen with one value: commits it and closes. */
  function pickOne(key: K, nativeEvent: Event | null): void {
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    const tab =
      nativeEvent instanceof KeyboardEvent && nativeEvent.key === "Tab";
    choice.pick(shape.fromKeys([key]), tab ? "tab" : "picker", nativeEvent);
    popup.close("picker");
  }

  /** What closing does besides closing: drops the search text, and commits ticks. */
  function afterClose(reason: PopupCloseReason, changed: boolean): void {
    announcer()?.cancel();
    sourceController.close();
    dropList();
    search.drop(reason);
    if (multiple && changed && COMMITTING_CLOSES.has(reason)) {
      controller.commit("picker", null);
    }
  }

  /** With one value, the chosen node shows as the tree opens: its ancestors open. */
  function revealChosen(): void {
    const chosen = chosenKeys[0];
    if (multiple || chosen === undefined) {
      return;
    }
    const closed = ancestorsOf(index.parentOf, chosen).filter(
      (key) => !view.isOpen(key),
    );
    if (closed.length > 0) {
      view.setOpen(closed, true);
    }
  }

  const isDisabled = useCallback((option: O) => option.disabled === true, []);
  const { navigableRows, chosenRow, nodeCount } = useTreeRowFacts(
    rows,
    chosenKeys,
  );

  const activation = useListActivation({
    listbox: list.listbox,
    // What the tree has settled on: its query, once a source answered it.
    settled: !sourced
      ? query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable,
    rows: navigableRows,
    chosenRow,
    // Typing leaves no node active, so ← and → move the caret.
    typingHighlights: false,
    disabledOptions,
    resultCount: nodeCount,
    announcer,
  });

  const { onExpand, onChoose } = useTreeActions<O>({
    rows,
    view,
    children,
    ticks,
    multiple,
    selectableParents,
    pickOne,
    announceLoading: () => {
      announcer()?.announce(`${strings.loading}…`);
    },
  });

  const dropList = useChoiceCombobox({
    control,
    controller,
    enabled: !display,
    listbox: list.listbox,
    root,
    editable: searchable,
    multiple,
    drivesField: !searchText,
    // A search box chooses on Tab only once something was typed.
    tabChooses: !multiple && (!searchable || query !== ""),
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey:
      multi.chips.length > 0 && interactive ? multi.chipKey : undefined,
  });

  // Changes made from code end the search too.
  useLayoutEffect(() => {
    search.report("api", null);
  });

  const { forget } = children;
  const reloader = useMemo(
    () => ({
      invalidate: () => {
        forget();
        sourceController.invalidate();
      },
    }),
    [forget, sourceController],
  );
  useChoiceHandle(handleRef, control, controller, popup, reloader);

  const rootClass = classNames(
    "gridkit-forms-tree-select",
    multiple && "is-multiple",
    searchable && "is-searchable",
    open && "is-open",
    state.value === null && "is-empty",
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
        active={list.active}
        searchable={searchable}
        searchText={searchText}
        customValue={false}
        interactive={interactive}
        clearable={clearable}
        onClear={clearValue}
        keys={chosenKeys}
        multiple={multiple}
        renderValue={undefined}
        placeholder={placeholder}
        optionOf={optionOf}
        lookupOf={lookupOf}
        chips={multi.chips}
        collapsed={!focus.focusWithin}
        maxChips={maxChips}
        onRemoveChip={multi.removeChip}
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
        popupRole="tree"
      />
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
          "gridkit-forms-tree-select-popup",
          densityClass(resolvedDensity),
        )}
      >
        <TreeList
          id={listId}
          rows={rows}
          matches={view.matches}
          query={query}
          multiple={multiple}
          tickOf={ticks.tickOf}
          isDisabled={isDisabled}
          active={list.active}
          renderOption={renderOption}
          virtualize={
            virtualize ?? (sourced || index.keys.length > VIRTUALIZE_ABOVE)
          }
          locale={locale}
          disabledOptions={disabledOptions}
          typeahead={!searchable}
          busy={catalog.busy}
          loadingText={strings.loading}
          retryText={strings.retry}
          aria-label={choice.fieldLabelId === undefined ? ariaLabel : undefined}
          aria-labelledby={choice.fieldLabelId ?? ariaLabelledBy}
          onListbox={list.setListbox}
          onActiveChange={(at, by) => {
            const row = at === null ? undefined : rows[at];
            list.onActiveChange(
              at,
              row?.kind === "node" ? row.option : null,
              by,
            );
          }}
          onChoose={onChoose}
          onExpand={onExpand}
          onNearEnd={
            catalog.pagedMore
              ? () => {
                  sourceController.loadMore();
                }
              : undefined
          }
        />
        <ChoiceStatus
          status={choiceStatus({
            query,
            source: sourced ? catalog.state : null,
            minLength: sourced ? (source?.minQueryLength ?? 0) : 0,
            creation: NOT_CREATING,
            optionCount: nodeCount,
            createRow: false,
            strings,
          })}
          limitHint={null}
        />
      </ChoicePopup>
    </div>
  );
}

function SingleTreeSelect<K extends OptionKey, T, F>(
  props: SingleTreeSelectProps<K, T, F>,
) {
  const [shape] = useState(singleShape<K, T>);
  return <TreeSelectControl {...props} shape={shape} />;
}

function MultipleTreeSelect<K extends OptionKey, T, F>(
  props: MultipleTreeSelectProps<K, T, F>,
) {
  const [shape] = useState(multipleShape<K, T>);
  return <TreeSelectControl {...props} shape={shape} />;
}

/**
 * A choice from a hierarchy: a `Select`-like control whose popup is a
 * tree, for a chart of accounts, cost centres or product categories. Its
 * value is the chosen node's key, `null` when nothing is chosen; with
 * `multiple`, the ticked nodes' keys in the order ticked, shown as chips,
 * where ticking a parent ticks its children and `valueMode` says which
 * ticked nodes the value holds. The tree comes from `options`, or from a
 * `source` that loads children as their parents open; a long one draws
 * only the rows in view. It follows the WAI-ARIA combobox with a tree
 * popup, with focus kept in the control, and takes every shared input
 * prop.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function TreeSelect<K extends OptionKey, T = unknown, F = undefined>(
  props: TreeSelectProps<K, T, F>,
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
        <MultipleTreeSelect {...props} />
      ) : (
        <SingleTreeSelect {...props} />
      )}
    </InputFrame>
  );
}

import {
  DEFAULT_MATCH_FIELDS,
  hasKey,
  moveActive,
  type ChangeSource,
  type ChoiceOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { AttachedListbox, ListboxChoice } from "@gridkitjs/forms-dom";
import {
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  densityClass,
  InputFrame,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import { useRootFocus } from "../useRootFocus";
import { ChoiceStatus, choiceStatus } from "./ChoiceStatus";
import { useGroupHandle } from "./groupField";
import {
  ListBoxSearch,
  useHighlight,
  useSettledAnnouncement,
} from "./listBoxParts";
import type {
  ListBoxControlProps,
  ListBoxProps,
  MultipleListBoxProps,
  SingleListBoxProps,
} from "./listBoxProps";
import { OptionList } from "./OptionList";
import {
  multipleShape,
  NO_OPTIONS,
  selectAllScope,
  singleShape,
  VIRTUALIZE_ABOVE,
} from "./selectModel";
import { useChoiceAnnouncer } from "./useCombobox";
import { useMultipleChoice } from "./useMultipleChoice";
import { chooseRow, useOptionRows } from "./useOptionRows";
import { useSelectField } from "./useSelectField";
import { ValidityCarrier } from "./ValidityCarrier";

export type {
  ListBoxCommonProps,
  ListBoxProps,
  MultipleListBoxProps,
  SingleListBoxProps,
} from "./listBoxProps";

const ALWAYS_SHOWN = (): boolean => true;
const NOT_CREATING = { kind: "idle" } as const;

/** The search box, else the list's tab stop: where `focus` goes. */
function listBoxFocusTarget(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    '.gridkit-forms-list-box-search-control, [data-gridkit-forms-row][tabindex="0"]',
  );
}

function ListBoxControl<K extends OptionKey, T, F, V, D extends object>({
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
  height,
  onQueryChange,
  onHighlightChange,
  onLoadError,
  selectionFollowsFocus = true,
  maxCount,
  minCount,
  selectAll: selectAllRow = false,
  ref,
  handleRef,
  validate,
  density,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: ListBoxControlProps<K, T, F, V, D>) {
  type O = ChoiceOption<K, T>;
  const { multiple } = shape;
  const settings = useFormSettings();
  const selectField = useSelectField<K, T, F, V, D>({
    name: "ListBox",
    field: { ...props, commitOnLeave: false },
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
    searchText: false,
    allowCustomValue: false,
    creates: false,
    maxCount,
    minCount,
    validate,
    onQueryChange,
    onQuery: askSource,
  });
  const { choice, chosenKeys, catalog, search, byLabel, locale } = selectField;
  const { controller, controlId, strings, setControl, setCarrier } = choice;
  const { sourced, controller: sourceController, pagedMore } = catalog;

  const display = choice.mode === "display";
  const interactive = !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const listId = searchable ? `${controlId}-list` : controlId;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [listbox, setListbox] = useState<AttachedListbox | null>(null);
  const [active, setActive] = useState<number | null>(null);
  useRootFocus(root, controller);
  useGroupHandle(handleRef, controller, root, listBoxFocusTarget);
  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );
  const highlight = useHighlight<O>(onHighlightChange);
  const limit = multiple ? (maxCount ?? null) : null;

  /** Typing in the search box asks the source for what was typed. */
  function askSource(query: string, changeSource: ChangeSource): void {
    catalog.searched(query, changeSource);
  }

  // A source is asked for its first page as the list appears.
  useEffect(() => {
    if (sourced) {
      sourceController.queryNow("");
    }
  }, [sourced, sourceController]);

  const multi = useMultipleChoice<K, T, F, V, D>({
    shape,
    controller,
    chosenKeys,
    limit,
    strings,
    showChips: false,
    optionOf: catalog.optionOf,
    lookupOf: catalog.lookupOf,
    announcer,
    isOpen: ALWAYS_SHOWN,
    onChanged: (nativeEvent) => {
      controller.commit("picker", nativeEvent);
    },
    allKeys: source?.allKeys ?? null,
    query: () => ({ text: search.current(), filters: filters as F }),
  });

  const optionRows = useOptionRows<K, T>({
    listed: catalog.listed,
    query: search.query,
    match,
    matchFields,
    locale,
    sourced,
    chosenKeys,
    limit,
    byLabel,
    canCreate: false,
    selectAll: selectAllScope(
      multiple && selectAllRow,
      pagedMore,
      source?.allKeys !== undefined,
    ),
    retry: catalog.failed,
    strings,
    selectingAll: multi.selectingAll,
    creating: false,
  });
  const { rows, shownOptions, isDisabled } = optionRows;

  useSettledAnnouncement(
    !sourced
      ? search.query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    shownOptions.length,
    announcer,
  );

  function onChoose(row: number, picked: ListboxChoice, event: Event): void {
    if (!interactive) {
      return;
    }
    chooseRow(optionRows, row, event, {
      selectAll: (nativeEvent) => {
        multi.chooseAll(shownOptions, pagedMore, nativeEvent);
      },
      create: () => undefined,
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
        } else if (!disabled && !hasKey(chosenKeys, option.value)) {
          controller.pick(
            shape.fromKeys([option.value]),
            "picker",
            "picker",
            nativeEvent,
          );
        }
      },
    });
  }

  /** ↓ in the search box moves into the list: its active row, the chosen one, else the first. */
  function enterList(event: ReactKeyboardEvent): void {
    if (event.key !== "ArrowDown" || event.altKey || listbox === null) {
      return;
    }
    const target =
      listbox.getActive() ??
      optionRows.chosenRow ??
      moveActive(
        optionRows.navigableRows,
        null,
        { kind: "first" },
        disabledOptions,
      );
    if (target !== null) {
      event.preventDefault();
      listbox.activate(target, "keyboard");
    }
  }

  const rootClass = classNames(
    "gridkit-forms-list-box",
    multiple && "is-multiple",
    searchable && "is-searchable",
    choice.disabled && "is-disabled",
    choice.readOnly && "is-readonly",
    display && "is-display",
    choice.severity !== null && `is-${choice.severity}`,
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
    choice.describedBy,
    ownMessagesId,
    ariaDescribedBy,
  );
  const listLabelledBy =
    ariaLabelledBy ??
    (ariaLabel === undefined ? choice.fieldLabelId : undefined);
  const query = search.query;

  return (
    <div
      ref={setRoot}
      className={rootClass}
      style={
        height === undefined
          ? style
          : ({
              ...style,
              "--gridkit-forms-list-box-height": height,
            } as CSSProperties)
      }
    >
      {searchable && (
        <ListBoxSearch
          id={controlId}
          listId={listId}
          setControl={setControl}
          query={query}
          placeholder={placeholder ?? strings.searchPlaceholder}
          clearLabel={strings.clear}
          disabled={choice.disabled}
          loading={catalog.busy}
          density={resolvedDensity}
          onClear={(event) => {
            search.setTyped("", "clear", event.nativeEvent);
          }}
          onKeyDown={enterList}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={describedBy}
        />
      )}
      <OptionList
        id={listId}
        listRef={searchable ? undefined : setControl}
        focus="roving"
        selectionFollowsFocus={
          !multiple && selectionFollowsFocus && interactive
        }
        disabled={choice.disabled}
        rows={rows}
        matches={optionRows.matches}
        query={query}
        isSelected={optionRows.isSelected}
        isDisabled={isDisabled}
        describeAction={optionRows.describeAction}
        multiple={multiple}
        stale={(catalog.busy || catalog.failed) && catalog.loaded !== null}
        busy={catalog.busy}
        setSize={
          sourced
            ? (catalog.loaded?.total ?? (pagedMore ? -1 : shownOptions.length))
            : null
        }
        onNearEnd={pagedMore ? sourceController.loadMore : undefined}
        active={active}
        columns={undefined}
        renderOption={renderOption}
        virtualize={
          virtualize ?? (sourced || catalog.listed.length > VIRTUALIZE_ABOVE)
        }
        locale={locale}
        disabledOptions={disabledOptions}
        typeahead
        aria-label={listLabelledBy === undefined ? ariaLabel : undefined}
        aria-labelledby={listLabelledBy}
        aria-describedby={searchable ? undefined : describedBy}
        aria-required={choice.required || undefined}
        aria-invalid={choice.invalid || undefined}
        aria-readonly={choice.readOnly || undefined}
        onListbox={setListbox}
        onActiveChange={(row, by) => {
          setActive(row);
          const shown = row === null ? undefined : rows[row];
          highlight(shown?.kind === "option" ? shown.option : null, by);
        }}
        onChoose={onChoose}
      />
      <ChoiceStatus
        status={choiceStatus({
          query,
          source: sourced ? catalog.state : null,
          minLength: sourced ? (source?.minQueryLength ?? 0) : 0,
          creation: NOT_CREATING,
          optionCount: shownOptions.length,
          createRow: false,
          strings,
        })}
        limitHint={
          optionRows.atLimit && limit !== null
            ? strings.maxChoicesReached(limit)
            : null
        }
      />
      <ValidityCarrier
        carrierRef={setCarrier}
        disabled={choice.disabled}
        readOnly={choice.readOnly}
      />
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}

function SingleListBox<K extends OptionKey, T, F>(
  props: SingleListBoxProps<K, T, F>,
) {
  const [shape] = useState(singleShape<K, T>);
  return <ListBoxControl {...props} shape={shape} />;
}

function MultipleListBox<K extends OptionKey, T, F>(
  props: MultipleListBoxProps<K, T, F>,
) {
  const [shape] = useState(multipleShape<K, T>);
  return <ListBoxControl {...props} shape={shape} />;
}

/**
 * A list of options always in view, the WAI-ARIA listbox: the arrow keys,
 * Home, End and PageUp and PageDown move through it, typing jumps to an
 * option by its label, and with one value the arrows choose as they move
 * (`selectionFollowsFocus`). Its value is the chosen option's key, `null`
 * when none is; with `multiple`, the chosen keys in the order chosen,
 * ticked with Space or a click, a range with Shift, every option with
 * Ctrl+A, and a "Select all" row with `selectAll`. `searchable` adds a
 * search box above the list that filters it; ↓ moves from it into the
 * list. Options sit in groups and can be drawn by `renderOption`; long
 * lists draw only the options in view, and a `source` loads them page by
 * page. Every change commits at once (`source` and `trigger` `"picker"`).
 * It takes every shared input prop: display mode, `readOnly` (the keys
 * move, nothing is chosen), `disabled`, messages with their severity,
 * density and the events of `@gridkitjs/forms`, whose details carry the
 * chosen options.
 *
 * Inside a `Field` the field's label names the list; outside one, `label`
 * and `description` draw a `Field` around it.
 */
export function ListBox<K extends OptionKey, T = unknown, F = undefined>(
  props: ListBoxProps<K, T, F>,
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
        <MultipleListBox {...props} />
      ) : (
        <SingleListBox {...props} />
      )}
    </InputFrame>
  );
}

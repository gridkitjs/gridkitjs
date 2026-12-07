import {
  matchCodeIn,
  sameCode,
  type CodeAnswer,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { ListboxActivation, ListboxChoice } from "@gridkitjs/forms-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DisplayValue } from "../DisplayValue";
import { ChoiceBox } from "../choice/ChoiceBox";
import { ChoiceListPopup } from "../choice/ChoiceListPopup";
import { NO_OPTIONS } from "../choice/selectModel";
import { useChoiceHandle, useChoicePopup } from "../choice/useChoicePopup";
import { useChoiceAnnouncer, useChoiceCombobox } from "../choice/useCombobox";
import { useOptionsByLabel } from "../choice/useCreateOption";
import { useListActivation } from "../choice/useListActivation";
import { chooseRow, useOptionRows } from "../choice/useOptionRows";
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
import type { LookupBaseProps } from "./lookupBaseProps";
import { descriptionId, LookupDescriptions } from "./LookupDescriptions";
import { LOOKUP_MATCH_FIELDS, lookupColumns } from "./lookupModel";
import { useLookupField } from "./useLookupField";
import { useLookupKeys } from "./useLookupKeys";

const NO_CHIPS: readonly never[] = [];
const NO_DESCRIPTIONS: readonly never[] = [];

/** Whether `event` is the key `key`, pressed with no modifier but Shift. */
function isKey(event: Event | null, key: string): event is KeyboardEvent {
  return (
    event instanceof KeyboardEvent &&
    event.key === key &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  );
}

function LookupControl<K extends OptionKey, R, F>({
  options = NO_OPTIONS,
  source,
  filters,
  valueOptions = NO_OPTIONS,
  cache,
  match = "contains",
  matchFields = LOOKUP_MATCH_FIELDS,
  renderOption,
  virtualize,
  disabledOptions = "skip",
  columns,
  descriptions = NO_DESCRIPTIONS,
  placeholder,
  prefix,
  suffix,
  clearable = false,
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
}: LookupBaseProps<K, R, F>) {
  type O = LookupOption<K, R>;
  const settings = useFormSettings();
  const field = useLookupField<K, R, F>({
    field: props,
    ref,
    options,
    valueOptions,
    source,
    filters,
    cache,
    match,
    matchFields,
    onLoadError,
    validate,
    onQueryChange,
    onQuery: (query, changeSource) => {
      // Typing asks the source for the code while the list shows.
      if (list.isOpen()) {
        catalog.searched(query, changeSource);
      }
    },
    onAnswer: (answer) => {
      afterAnswer(answer);
    },
  });
  const { choice, catalog, search, chosenKeys, locale, resolver } = field;
  const { controller: sourceController, sourced, listed, optionOf } = catalog;
  const { controller, state, control, strings, controlId, setControl } = choice;
  // A lookup creates nothing, so no label stops a creation.
  const noLabels = useOptionsByLabel(listed, locale, false);

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const listId = `${controlId}-list`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  // How the active row became active: Tab takes only one the keys moved to.
  const [activeBy, setActiveBy] = useState<ListboxActivation | null>(null);
  const keys = useLookupKeys(controller);
  const { enterPressed } = keys;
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
      // Records that failed to load are asked again.
      catalog.askAgain();
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", search.current());
    },
    onClosed: () => {
      afterClose();
    },
  });
  const { popup, open, listbox: shownListbox, active } = list;

  /** Closing keeps the typed text, which a commit reads. */
  function afterClose(): void {
    announcer()?.cancel();
    sourceController.close();
    setActiveBy(null);
    dropList();
  }

  /** A commit read the code: a record found, or none typed, closes the list. */
  function afterAnswer(answer: CodeAnswer<O> | null): void {
    const found = answer?.kind === "resolved" ? answer.match : null;
    if (answer !== null && found?.kind !== "exact") {
      return;
    }
    if (found?.kind === "exact") {
      announcer()?.announce(
        strings.lookupChosen(
          found.option.label,
          found.option.description ?? "",
        ),
      );
    }
    if (list.isOpen()) {
      popup.close("picker");
    }
  }

  // Enter on a code several records have, or only partly match, lists
  // them, so the user picks one.
  const latestOpen = useRef(popup.open);
  useLayoutEffect(() => {
    latestOpen.current = popup.open;
  });
  useEffect(
    () =>
      resolver.subscribe(() => {
        const answer = resolver.getState();
        if (
          answer.kind === "resolved" &&
          (answer.match.kind === "several" ||
            answer.match.kind === "partial") &&
          enterPressed() &&
          control !== null &&
          control.ownerDocument.activeElement === control
        ) {
          latestOpen.current("keyboard");
        }
      }),
    [resolver, control, enterPressed],
  );

  const optionRows = useOptionRows<K, R>({
    listed,
    query: search.query,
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

  /** The row of the one record whose code is `query`, which Enter takes at once. */
  function exactRow(query: string): number | null {
    const found = matchCodeIn(shownOptions, query, locale);
    if (found.kind !== "exact" || isDisabled(found.option)) {
      return null;
    }
    const row = rows.findIndex(
      (shown) => shown.kind === "option" && shown.option === found.option,
    );
    return row === -1 ? null : row;
  }

  const activation = useListActivation({
    listbox: shownListbox,
    // What the list has settled on: its query, once a source answered it.
    settled: !sourced
      ? search.query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable: true,
    rows: optionRows.navigableRows,
    chosenRow: optionRows.chosenRow,
    typingHighlights: true,
    typingRow: exactRow,
    disabledOptions,
    resultCount: shownOptions.length,
    announcer,
  });

  /** A record chosen from the list: picked, and the list closed. */
  function pickOne(option: O, nativeEvent: Event | null): void {
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    choice.pick(
      option.value,
      isKey(nativeEvent, "Tab") ? "tab" : "picker",
      nativeEvent,
    );
    popup.close("picker");
  }

  function onChoose(row: number, _picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: () => undefined,
      create: () => undefined,
      retry: sourceController.retry,
      option: (option, nativeEvent) => {
        if (isDisabled(option)) {
          return;
        }
        // A record typing made active was never chosen: Enter reads the
        // code, which it matches exactly.
        if (isKey(nativeEvent, "Enter") && activeBy === "typing") {
          controller.commit("enter", nativeEvent);
          return;
        }
        pickOne(option, nativeEvent);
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
    tabChooses: activeBy === "keyboard",
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      // A press on the code places the caret; typing opens the list only
      // once there is text to search for.
      if (
        nativeEvent instanceof MouseEvent ||
        (reason === "typing" && search.current().trim() === "")
      ) {
        return;
      }
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey: undefined,
  });

  useChoiceHandle(handleRef, control, controller, popup, sourceController);

  const value = state.value;
  const chosen = value === null ? null : optionOf(value);
  const { draft } = state;
  const checking = draft.kind === "text" && draft.reading.kind === "resolving";
  // Typed text that is not the value's code leaves the value undescribed.
  const pending =
    draft.kind === "text" && !sameCode(draft.text, chosen?.label ?? "", locale);
  const resolving = value !== null && catalog.lookupOf(value) === "resolving";
  const shownColumns = useMemo(
    () => columns ?? lookupColumns(strings),
    [columns, strings],
  );

  const rootClass = classNames(
    "gridkit-forms-lookup",
    open && "is-open",
    value === null && "is-empty",
    checking && "is-checking",
    pending && "is-pending",
    resolving && "is-resolving",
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

  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  return (
    <div ref={setRoot} className={rootClass} style={style}>
      <ChoiceBox
        popup={popup}
        open={open}
        control={control}
        editable
        hasPopup={false}
        interactive={interactive}
        disabled={choice.disabled}
        readOnly={choice.readOnly}
        severity={choice.severity}
        loading={loading || checking}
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
          className="gridkit-forms-lookup-code"
          role="combobox"
          // The markup's starting point, before the combobox attaches and
          // keeps it current; React never writes it again.
          aria-expanded={false}
          type="text"
          aria-autocomplete="list"
          autoComplete="off"
          disabled={choice.disabled}
          readOnly={choice.readOnly}
          autoFocus={autoFocus}
          placeholder={placeholder}
          defaultValue={choice.text}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={joinIds(
            ...descriptions.map((_, index) => descriptionId(controlId, index)),
            hasNode(prefix) && prefixId,
            hasNode(suffix) && suffixId,
            choice.describedBy,
            ownMessagesId,
            ariaDescribedBy,
          )}
          aria-required={choice.required || undefined}
          aria-invalid={choice.invalid || undefined}
          aria-busy={loading || checking || resolving || undefined}
          onKeyDownCapture={keys.onKeyDownCapture}
          onKeyDown={keys.onKeyDown}
        />
      </ChoiceBox>
      {descriptions.length > 0 && (
        <LookupDescriptions
          descriptions={descriptions}
          option={pending ? null : chosen}
          controlId={controlId}
        />
      )}
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
      <ChoiceListPopup
        kind="lookup"
        popup={popup}
        density={resolvedDensity}
        optionRows={optionRows}
        catalog={catalog}
        minQueryLength={source?.minQueryLength ?? 0}
        creation={{ kind: "idle" }}
        limit={null}
        strings={strings}
        id={listId}
        query={search.query}
        multiple={false}
        active={active}
        columns={shownColumns}
        renderOption={renderOption}
        virtualize={virtualize}
        locale={locale}
        disabledOptions={disabledOptions}
        typeahead={false}
        aria-label={choice.fieldLabelId === undefined ? ariaLabel : undefined}
        aria-labelledby={choice.fieldLabelId ?? ariaLabelledBy}
        onListbox={list.setListbox}
        onActiveChange={(row, option, by) => {
          setActiveBy(row === null ? null : by);
          list.onActiveChange(row, option, by);
        }}
        onChoose={onChoose}
      />
    </div>
  );
}

/**
 * The part of a lookup that needs no grid: a code field whose typed code
 * resolves on commit (Enter, Tab or leaving it) to the record with that
 * code, at once from what is loaded or by asking the source, and
 * otherwise stays as typed with an error; suggestions in columns as the
 * code is typed; and read-only description fields showing the chosen
 * record. `@gridkitjs/forms-lookup` draws it as `Lookup`.
 */
export function LookupBase<K extends OptionKey, R = unknown, F = undefined>(
  props: LookupBaseProps<K, R, F>,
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
      <LookupControl {...props} />
    </InputFrame>
  );
}

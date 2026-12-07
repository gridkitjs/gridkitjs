import {
  clearKeys,
  sameCode,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { DisplayValue } from "../DisplayValue";
import { ChoiceBox } from "../choice/ChoiceBox";
import { ChoiceListPopup } from "../choice/ChoiceListPopup";
import { NO_OPTIONS } from "../choice/selectModel";
import { choiceHandle, useChoicePopup } from "../choice/useChoicePopup";
import { useChoiceAnnouncer } from "../choice/useCombobox";
import { useChipsFocus, useMultipleChoice } from "../choice/useMultipleChoice";
import { ValidityCarrier } from "../choice/ValidityCarrier";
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
import type {
  LookupBaseProps,
  LookupControlProps,
  MultipleLookupBaseProps,
  SingleLookupBaseProps,
} from "./lookupBaseProps";
import {
  descriptionId,
  LookupDescriptions,
  lookupChips,
} from "./LookupDescriptions";
import {
  LOOKUP_MATCH_FIELDS,
  lookupColumns,
  multipleLookupShape,
  singleLookupShape,
} from "./lookupModel";
import { LookupPickerButton, LookupPickerDialog } from "./LookupPickerDialog";
import { useLookupField } from "./useLookupField";
import { useLookupKeys } from "./useLookupKeys";
import { useLookupList } from "./useLookupList";
import { useLookupPicker } from "./useLookupPicker";
import { useLookupQuery } from "./useLookupQuery";

const NO_DESCRIPTIONS: readonly never[] = [];

/** Whether `event` is F4 with no modifier, which opens the picker. */
function isPickerKey(event: ReactKeyboardEvent): boolean {
  return (
    event.key === "F4" &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

/**
 * The field's name as text, for the picker's button and title:
 * `aria-label`, else the text of what labels the control, without the
 * required or optional marker; `""` while there is none.
 */
function fieldName(
  control: HTMLElement | null,
  ariaLabel: string | undefined,
): string {
  if (ariaLabel !== undefined) {
    return ariaLabel;
  }
  // Null on the server, where `HTMLInputElement` is not defined.
  if (control === null) {
    return "";
  }
  const label =
    control instanceof HTMLInputElement ? control.labels?.[0] : undefined;
  if (label === undefined) {
    return "";
  }
  const copy = label.cloneNode(true);
  if (!(copy instanceof Element)) {
    return "";
  }
  for (const marker of copy.querySelectorAll(
    ".gridkit-forms-field-required, .gridkit-forms-field-optional",
  )) {
    marker.remove();
  }
  return copy.textContent.trim();
}

function LookupControl<K extends OptionKey, R, F, V, D extends object>({
  shape,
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
  maxCount,
  maxChips,
  onOpenChange,
  picker,
  onPickerOpenChange,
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
}: LookupControlProps<K, R, F, V, D>) {
  type O = LookupOption<K, R>;
  const { multiple } = shape;
  const settings = useFormSettings();
  const limit = multiple ? (maxCount ?? null) : null;
  // The picker's dialog counts as inside the field; it is known once the
  // picker is made, after the field it needs.
  const insidePicker = useRef<(node: Node) => boolean>(() => false);
  const isInside = useCallback((node: Node) => insidePicker.current(node), []);
  const field = useLookupField<K, R, F, V, D>({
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
    maxCount,
    validate,
    onQueryChange,
    onQuery: (query, changeSource) => {
      // Typing asks the source for the code while the list shows.
      if (list.isOpen()) {
        catalog.searched(query, changeSource);
      }
      lookupQuery.edited();
    },
    onAnswer: (answer) => {
      lookupList.answered(answer);
    },
    isInside,
  });
  const { choice, catalog, search, chosenKeys, locale } = field;
  const { controller: sourceController, optionOf, lookupOf } = catalog;
  const { controller, state, control, strings, controlId, setControl } = choice;

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const listId = `${controlId}-list`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const focus = useChipsFocus(controller);
  const keys = useLookupKeys(controller);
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
      lookupList.opening(reason);
      // Records that failed to load are asked again.
      catalog.askAgain();
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", search.current());
    },
    onClosed: (reason, changed) => {
      lookupList.closed(reason, changed);
    },
  });
  const { popup, open, active } = list;

  const multi = useMultipleChoice<K, R, F, V, D>({
    shape,
    controller,
    chosenKeys,
    limit,
    strings,
    showChips: multiple,
    optionOf,
    lookupOf,
    announcer,
    isOpen: list.isOpen,
    onChanged: list.markChanged,
    allKeys: null,
    query: () => ({ text: search.current(), filters: filters as F }),
  });
  const lookupList = useLookupList<K, R, F, V, D>({
    field,
    shape,
    list,
    display,
    interactive,
    root,
    match,
    matchFields,
    disabledOptions,
    limit,
    announcer,
    enterPressed: keys.enterPressed,
    multi,
    hasPicker: picker !== undefined,
    isInside,
  });
  const lookupQuery = useLookupQuery<K, R, F, V, D>({
    shape,
    controller,
    control,
    root,
    search,
    resolver: field.resolver,
    resolveCode: field.resolveCode,
    limit,
    strings,
    announcer,
  });

  const lookupPicker = useLookupPicker<K, R, F, V, D>({
    picker,
    shape,
    field,
    enabled: interactive,
    root,
    onPickerOpenChange,
    onOpening: () => {
      if (list.isOpen()) {
        popup.close("button");
      }
    },
  });
  const { isInside: inPicker, open: openPicker, dispatch } = lookupPicker;
  useLayoutEffect(() => {
    insidePicker.current = inPicker;
  }, [inPicker]);
  const pickerOpen = lookupPicker.state.kind === "open";
  // Read from the page once the control is in it.
  const name = fieldName(control, ariaLabel);

  const { open: openList, close: closeList } = popup;
  useImperativeHandle(
    handleRef,
    () => ({
      ...choiceHandle(
        control,
        controller,
        { open: openList, close: closeList },
        sourceController,
      ),
      openPicker: () => {
        openPicker("button");
      },
      closePicker: () => {
        dispatch({ type: "cancel", reason: "cancel" });
      },
    }),
    [
      control,
      controller,
      openList,
      closeList,
      sourceController,
      openPicker,
      dispatch,
    ],
  );

  const { draft } = state;
  const firstKey = chosenKeys[0];
  const chosen = multiple || firstKey === undefined ? null : optionOf(firstKey);
  const checking =
    lookupQuery.checking ||
    (draft.kind === "text" && draft.reading.kind === "resolving");
  // Typed text that is not the value's code leaves the value undescribed.
  const pending =
    draft.kind === "text" && !sameCode(draft.text, chosen?.label ?? "", locale);
  const resolving = chosenKeys.some((key) => lookupOf(key) === "resolving");
  const shownColumns = useMemo(
    () => columns ?? lookupColumns(strings),
    [columns, strings],
  );
  const chips = lookupChips(multi.chips, chosenKeys, optionOf);
  const describes = !multiple && descriptions.length > 0;

  const rootClass = classNames(
    "gridkit-forms-lookup",
    multiple && "is-multiple",
    open && "is-open",
    pickerOpen && "is-picker-open",
    chosenKeys.length === 0 && "is-empty",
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
        {describes && chosen !== null && (
          <LookupDescriptions
            descriptions={descriptions}
            option={chosen}
            loading={null}
            controlId={controlId}
          />
        )}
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
    if (multiple) {
      search.setTyped("", "clear", nativeEvent);
    }
  }

  const hasText = multiple
    ? chosenKeys.length > 0 || search.query !== ""
    : choice.text !== "";
  // Enter and Tab go to a row the keys or the pointer moved to.
  const listChooses =
    active !== null &&
    (lookupList.activeBy === "keyboard" || lookupList.activeBy === "pointer");
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  const pickerId = `${controlId}-picker`;
  return (
    <>
      <div
        ref={setRoot}
        className={rootClass}
        style={style}
        onFocus={focus.onFocus}
        onBlur={focus.onBlur}
      >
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
          onClear={clearable && interactive && hasText ? clearValue : null}
          chips={chips}
          chipsLabel={strings.chosenList}
          collapsed={!focus.focusWithin}
          maxChips={maxChips}
          onRemoveChip={multi.removeChip}
          chipList={multi.chipList}
          button={
            picker !== undefined && (
              <LookupPickerButton
                open={pickerOpen}
                dialogId={pickerId}
                label={strings.lookupOpenPicker(name)}
                disabled={!interactive}
                onOpen={() => {
                  openPicker("button");
                }}
              />
            )
          }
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
            placeholder={chips.length > 0 ? undefined : placeholder}
            defaultValue={multiple ? "" : choice.text}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={joinIds(
              ...(describes
                ? descriptions.map((_, index) =>
                    descriptionId(controlId, index),
                  )
                : []),
              hasNode(prefix) && prefixId,
              hasNode(suffix) && suffixId,
              choice.describedBy,
              ownMessagesId,
              ariaDescribedBy,
            )}
            aria-required={choice.required || undefined}
            aria-invalid={choice.invalid || undefined}
            aria-busy={loading || checking || resolving || undefined}
            aria-keyshortcuts={picker === undefined ? undefined : "F4"}
            onKeyDownCapture={(event) => {
              keys.onKeyDownCapture(event);
              lookupQuery.keyDown(event, listChooses);
            }}
            onKeyDown={(event) => {
              keys.onKeyDown(event);
              if (picker !== undefined && isPickerKey(event)) {
                event.preventDefault();
                openPicker("keyboard");
              }
            }}
          />
        </ChoiceBox>
        {multiple && (
          <ValidityCarrier
            carrierRef={choice.setCarrier}
            disabled={choice.disabled}
            readOnly={choice.readOnly}
          />
        )}
        {describes && (
          <LookupDescriptions
            descriptions={descriptions}
            option={pending ? null : chosen}
            loading={resolving ? `${strings.loading}…` : null}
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
          optionRows={lookupList.optionRows}
          catalog={catalog}
          minQueryLength={source?.minQueryLength ?? 0}
          creation={{ kind: "idle" }}
          limit={limit}
          strings={strings}
          id={listId}
          query={search.query}
          multiple={multiple}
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
          onActiveChange={lookupList.onActiveChange}
          onChoose={lookupList.onChoose}
        />
      </div>
      {picker !== undefined && (
        <LookupPickerDialog
          picker={picker}
          state={lookupPicker}
          id={pickerId}
          title={picker.title ?? strings.lookupPickerTitle(name)}
          filters={filters as F}
          density={resolvedDensity}
          strings={strings}
          limit={limit}
          optionOf={optionOf}
          lookupOf={lookupOf}
        />
      )}
    </>
  );
}

function SingleLookup<K extends OptionKey, R, F>(
  props: SingleLookupBaseProps<K, R, F>,
) {
  const [shape] = useState(singleLookupShape<K, R>);
  return <LookupControl {...props} shape={shape} />;
}

function MultipleLookup<K extends OptionKey, R, F>(
  props: MultipleLookupBaseProps<K, R, F>,
) {
  const [shape] = useState(multipleLookupShape<K, R>);
  return <LookupControl {...props} shape={shape} />;
}

/**
 * The part of a lookup that needs no grid: a code field whose typed code
 * resolves on commit (Enter, Tab or leaving it) to the record with that
 * code, at once from what is loaded or by asking the source, and
 * otherwise stays as typed with an error; suggestions in columns as the
 * code is typed; and read-only description fields showing the chosen
 * record. With `multiple` it holds several records as chips, and each
 * code resolved adds one. `@gridkitjs/forms-lookup` draws it as `Lookup`.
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
      {props.multiple === true ? (
        <MultipleLookup {...props} />
      ) : (
        <SingleLookup {...props} />
      )}
    </InputFrame>
  );
}

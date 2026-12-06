import {
  DEFAULT_MATCH_FIELDS,
  hasTagSeparator,
  splitTags,
  type ChoiceOption,
} from "@gridkitjs/forms-core";
import type { ListboxChoice } from "@gridkitjs/forms-dom";
import {
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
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
import { ChoiceBox } from "./ChoiceBox";
import type { Chip, ChipListHandle } from "./ChipList";
import { ChoiceListPopup } from "./ChoiceListPopup";
import { NO_OPTIONS } from "./selectModel";
import { trimTag } from "./tagInputModel";
import type { TagInputProps } from "./tagInputProps";
import { useChoiceHandle, useChoicePopup } from "./useChoicePopup";
import { useChoiceAnnouncer, useChoiceCombobox } from "./useCombobox";
import { useOptionsByLabel } from "./useCreateOption";
import { useListActivation } from "./useListActivation";
import { useChipsFocus } from "./useMultipleChoice";
import { chooseRow, useOptionRows } from "./useOptionRows";
import { useTagInputField } from "./useTagInputField";
import { useTagTyping } from "./useTagTyping";

export type { InvalidTags } from "./tagInputModel";
export type { TagInputProps } from "./tagInputProps";

const COMMA: readonly string[] = [","];

/**
 * `keyCode` is deprecated, but 229 is the only sign WebKit gives that the
 * Enter ending a composition went to the input method.
 */
interface LegacyKeyboardEvent {
  readonly keyCode: number;
}

function isComposing(event: KeyboardEvent): boolean {
  const legacy: LegacyKeyboardEvent = event;
  return event.isComposing || legacy.keyCode === 229;
}

function TagInputControl<T, F>({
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
  separators = COMMA,
  allowDuplicates = false,
  parseTag = trimTag,
  validateTag,
  invalidTags = "mark",
  maxCount,
  addOnBlur = true,
  maxChips,
  inputMode,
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
}: TagInputProps<T, F>) {
  type O = ChoiceOption<string, T>;
  const settings = useFormSettings();
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const field = useTagInputField<T, F>({
    field: props,
    ref,
    options,
    source,
    filters,
    cache,
    match,
    matchFields,
    onLoadError,
    separators,
    allowDuplicates,
    parseTag,
    validateTag,
    invalidTags,
    maxCount,
    validate,
    announcer: () => announcer(),
    onQueryChange,
    onQuery: (query, changeSource) => {
      if (list.isOpen()) {
        catalog.searched(query, changeSource);
      }
    },
  });
  const { choice, catalog, search, locale, isInvalid, chosenKeys } = field;
  const { addTags, removeAt } = field;
  const { controller, state, control, strings, controlId } = choice;
  const { setControl, setCarrier } = choice;
  const { controller: sourceController, sourced, listed } = catalog;
  const noLabels = useOptionsByLabel(listed, locale, false);
  const suggests = options.length > 0 || source !== undefined;
  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );

  const display = choice.mode === "display";
  const interactive = !display && !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const listId = `${controlId}-list`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const focus = useChipsFocus(controller);
  const chipList = useRef<ChipListHandle>(null);
  const tags = state.value;

  const list = useChoicePopup<O>({
    enabled: interactive && suggests,
    onOpenChange,
    onHighlightChange,
    onOpening: (reason) => {
      activation.opened(reason);
    },
    onOpened: (reason) => {
      catalog.opened(reason === "typing", search.current());
    },
    onClosed: () => {
      announcer()?.cancel();
      sourceController.close();
      dropList();
    },
  });
  const { popup, open, listbox: shownListbox, active } = list;

  const optionRows = useOptionRows<string, T>({
    listed,
    query: search.query,
    match,
    matchFields,
    locale,
    sourced,
    chosenKeys,
    limit: maxCount ?? null,
    byLabel: noLabels,
    canCreate: false,
    selectAll: null,
    retry: catalog.failed,
    strings,
    selectingAll: false,
    creating: false,
  });
  const { shownOptions, isDisabled } = optionRows;

  const activation = useListActivation({
    listbox: shownListbox,
    settled: !sourced
      ? search.query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable: true,
    rows: optionRows.navigableRows,
    chosenRow: null,
    typingHighlights: false,
    disabledOptions,
    resultCount: shownOptions.length,
    announcer,
  });

  /** A suggestion chosen: added, or removed when it is a tag already. */
  function onChoose(row: number, _picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: () => undefined,
      create: () => undefined,
      retry: sourceController.retry,
      option: (option, nativeEvent) => {
        const index = tags?.indexOf(option.label) ?? -1;
        if (index >= 0) {
          removeAt(index, "picker", nativeEvent);
        } else if (!isDisabled(option)) {
          addTags([option.label], "", "picker", nativeEvent);
        }
      },
    });
  }

  const chips = useMemo(
    (): readonly Chip[] =>
      (tags ?? []).map((tag, index) => ({
        id: String(index),
        label: tag,
        lookup: "known",
        removable: true,
        invalid: isInvalid(tag),
      })),
    [tags, isInvalid],
  );

  // Before the combobox, so a tag left on leaving is in what it commits.
  useTagTyping({ control, root, separators, addOnBlur, interactive, addTags });

  const dropList = useChoiceCombobox({
    control,
    controller,
    enabled: !display,
    listbox: shownListbox,
    root,
    editable: true,
    popup: suggests,
    multiple: true,
    drivesField: true,
    tabChooses: false,
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey:
      chips.length > 0 && interactive
        ? (key, nativeEvent) => {
            if (key === "previous") {
              chipList.current?.focusLast();
            } else {
              removeAt(chips.length - 1, "remove", nativeEvent);
            }
          }
        : undefined,
  });

  useChoiceHandle(handleRef, control, controller, popup, sourceController);

  const rootClass = classNames(
    "gridkit-forms-tag-input",
    open && "is-open",
    tags === null && "is-empty",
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

  /** Enter adds the text, ahead of the combobox and the list. */
  function onKeyDownCapture(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (event.target !== control || isComposing(event.nativeEvent)) {
      return;
    }
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    const text = search.current();
    if (event.key === "Enter" && !modified && !event.shiftKey) {
      if (open && active !== null) {
        return;
      }
      if (text.trim() !== "") {
        event.preventDefault();
        addTags([text], "", "typing", event.nativeEvent);
      } else if (open) {
        event.preventDefault();
        popup.close("picker");
        controller.commit("enter", event.nativeEvent);
      }
    } else if (
      event.key === "Tab" &&
      !modified &&
      addOnBlur &&
      text.trim() !== ""
    ) {
      addTags([text], "", "typing", event.nativeEvent);
    }
  }

  /** Pasted text holding a separator or a line break is all tags. */
  function onPaste(event: ReactClipboardEvent<HTMLInputElement>): void {
    const pasted = event.clipboardData.getData("text/plain");
    const splits =
      /[\r\n]/u.test(pasted) || hasTagSeparator(pasted, separators);
    if (!interactive || !splits) {
      return;
    }
    event.preventDefault();
    const box = event.currentTarget;
    const start = box.selectionStart ?? box.value.length;
    const end = box.selectionEnd ?? start;
    const text = box.value.slice(0, start) + pasted + box.value.slice(end);
    addTags(splitTags(text, separators), "", "paste", event.nativeEvent);
  }

  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  return (
    <div
      ref={setRoot}
      className={rootClass}
      style={style}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      onKeyDownCapture={onKeyDownCapture}
    >
      <ChoiceBox
        popup={popup}
        open={open}
        control={control}
        editable
        hasPopup={suggests}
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
          clearable && interactive && tags !== null
            ? (nativeEvent) => {
                search.setTyped("", "clear", nativeEvent);
                choice.clear(nativeEvent);
              }
            : null
        }
        chips={chips}
        chipsLabel={strings.tagEntries}
        collapsed={!focus.focusWithin}
        maxChips={maxChips}
        onRemoveChip={(chip, nativeEvent) => {
          removeAt(Number(chip.id), "remove", nativeEvent);
        }}
        chipList={chipList}
      >
        <input
          ref={setControl}
          id={controlId}
          className="gridkit-forms-tag-input-control"
          role={suggests ? "combobox" : undefined}
          // The markup's starting point, before the combobox attaches and
          // keeps it current; React never writes it again.
          aria-expanded={suggests ? false : undefined}
          aria-autocomplete={suggests ? "list" : undefined}
          type="text"
          autoComplete="off"
          disabled={choice.disabled}
          readOnly={choice.readOnly}
          autoFocus={autoFocus}
          inputMode={inputMode}
          enterKeyHint="enter"
          placeholder={chips.length > 0 ? undefined : placeholder}
          defaultValue=""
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
          onPaste={onPaste}
        />
      </ChoiceBox>
      <input
        ref={setCarrier}
        className="gridkit-forms-sr-only"
        data-gridkit-forms-validity=""
        tabIndex={-1}
        aria-hidden="true"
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
      {suggests && (
        <ChoiceListPopup
          kind="tag-input"
          popup={popup}
          density={resolvedDensity}
          optionRows={optionRows}
          catalog={catalog}
          minQueryLength={source?.minQueryLength ?? 0}
          creation={{ kind: "idle" }}
          limit={maxCount ?? null}
          strings={strings}
          id={listId}
          query={search.query}
          multiple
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
      )}
    </div>
  );
}

/**
 * A text box that turns what is typed into tags, shown as chips: e-mail
 * recipients, labels, keywords. Its value is the list of tags, `null`
 * while there is none. Enter or a separator (a comma by default) ends a
 * tag, a paste holding separators or line breaks becomes several, and
 * leaving the box keeps its text as a tag. `validateTag` checks each tag
 * as it is added; with `invalidTags` a refused one is kept and marked or
 * left as text. `options` or a `source` suggest tags as they are typed. It
 * takes every shared input prop: display mode, `readOnly`, `disabled`,
 * messages with their severity, density and the events of
 * `@gridkitjs/forms`, whose details carry the tags added and removed.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function TagInput<T = unknown, F = undefined>(
  props: TagInputProps<T, F>,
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
      <TagInputControl {...props} />
    </InputFrame>
  );
}

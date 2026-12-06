import {
  keyText,
  type ChoiceOption,
  type FormsMessages,
  type KeyLookup,
  type OptionKey,
  type Severity,
} from "@gridkitjs/forms-core";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
  RefCallback,
} from "react";
import { classNames } from "../field/parts";
import type { PickerPopup } from "../picker/usePickerPopup";
import type { Density } from "../settings";
import {
  ChevronDownIcon,
  ControlBox,
  hasNode,
  joinIds,
  keepFocus,
} from "../text/parts";
import { ChipList, type Chip, type ChipListHandle } from "./ChipList";
import type { ChoiceField } from "./useChoiceField";

/** The attributes a select's control has, whether a search box or a button. */
interface SelectControlAttributes {
  readonly id: string;
  readonly disabled: boolean;
  readonly autoFocus: boolean | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby": string | undefined;
  readonly "aria-required": true | undefined;
  readonly "aria-invalid": true | undefined;
  readonly "aria-busy": true | undefined;
}

/** What either control of a select draws from. */
interface SelectControlElementProps {
  readonly attributes: SelectControlAttributes;
  readonly controlRef: RefCallback<HTMLElement>;
  readonly readOnly: boolean;
  readonly onKeyDown: (event: ReactKeyboardEvent) => void;
}

/** The control of a searchable select: a text box whose typing searches. */
function SelectSearchBox({
  attributes,
  controlRef,
  readOnly,
  onKeyDown,
  placeholder,
  defaultValue,
}: SelectControlElementProps & {
  readonly placeholder: string | undefined;
  /** Its text as it mounts; forms-dom keeps it after. */
  readonly defaultValue: string;
}) {
  return (
    <input
      {...attributes}
      ref={controlRef}
      className="gridkit-forms-select-control"
      role="combobox"
      // The markup's starting point, before the combobox attaches and keeps
      // it current; React never writes it again.
      aria-expanded={false}
      type="text"
      aria-autocomplete="list"
      autoComplete="off"
      readOnly={readOnly}
      placeholder={placeholder}
      defaultValue={defaultValue}
      onKeyDown={onKeyDown}
    />
  );
}

// Safari does not focus a button that is pressed, and moves focus out of
// it instead; the list's keys and the field's commit on leaving both need
// focus in the control.
function focusOnPress(event: ReactMouseEvent<HTMLButtonElement>): void {
  if (event.button === 0) {
    event.preventDefault();
    event.currentTarget.focus();
  }
}

/** The control of a select-only select: a button showing the value. */
function SelectButton({
  attributes,
  controlRef,
  readOnly,
  onKeyDown,
  children,
}: SelectControlElementProps & { readonly children: ReactNode }) {
  return (
    <button
      {...attributes}
      ref={controlRef}
      className="gridkit-forms-select-control"
      role="combobox"
      // As the search box's: the combobox keeps it current.
      aria-expanded={false}
      type="button"
      aria-haspopup="listbox"
      aria-readonly={readOnly || undefined}
      onKeyDown={onKeyDown}
      onMouseDown={focusOnPress}
    >
      {children}
    </button>
  );
}

/** What a select-only button shows of its value. */
interface ChosenValueProps<K extends OptionKey, T> {
  readonly keys: readonly K[];
  readonly multiple: boolean;
  readonly renderValue:
    ((options: readonly ChoiceOption<K, T>[]) => ReactNode) | undefined;
  readonly placeholder: string | undefined;
  /** The value as text, read by a screen reader beside the chips. */
  readonly text: string;
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  readonly lookupOf: (key: K) => KeyLookup<ChoiceOption<K, T>>["kind"];
  readonly strings: FormsMessages;
}

/**
 * A select-only button's content: the placeholder, the chosen label (or
 * "Loading…" while it is asked for), `renderValue`'s drawing, or with
 * chips beside it, the value as text for a screen reader alone.
 */
function ChosenValue<K extends OptionKey, T>({
  keys,
  multiple,
  renderValue,
  placeholder,
  text,
  optionOf,
  lookupOf,
  strings,
}: ChosenValueProps<K, T>) {
  const chosen = keys.map((key) => optionOf(key));
  const firstKey = keys[0];
  if (firstKey === undefined) {
    return (
      <span className="gridkit-forms-select-placeholder">{placeholder}</span>
    );
  }
  if (multiple && renderValue === undefined) {
    // The chips beside it show the value; a combobox holds no buttons.
    return <span className="gridkit-forms-sr-only">{text}</span>;
  }
  if (renderValue !== undefined && chosen.every((option) => option !== null)) {
    return (
      <span className="gridkit-forms-select-value">{renderValue(chosen)}</span>
    );
  }
  const status = lookupOf(firstKey);
  return (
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

/**
 * The chevron at the end of a select's box. Beside a search box it is a
 * button of its own that toggles the list; beside a select-only button it
 * only passes a press to the control.
 */
function SelectChevron({
  searchable,
  open,
  listId,
  label,
  interactive,
  onToggle,
  onPress,
}: {
  readonly searchable: boolean;
  readonly open: boolean;
  readonly listId: string;
  readonly label: string;
  readonly interactive: boolean;
  readonly onToggle: () => void;
  readonly onPress: (event: ReactMouseEvent) => void;
}) {
  if (!searchable) {
    return (
      <span
        className="gridkit-forms-select-chevron"
        aria-hidden="true"
        onMouseDown={onPress}
      >
        <ChevronDownIcon />
      </span>
    );
  }
  return (
    <button
      type="button"
      className={classNames("gridkit-forms-choice-button", open && "is-open")}
      tabIndex={-1}
      aria-label={label}
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      disabled={!interactive}
      onMouseDown={keepFocus}
      onClick={onToggle}
    >
      <ChevronDownIcon />
    </button>
  );
}

/** What a select's box draws from. */
interface SelectBoxProps {
  readonly popup: PickerPopup;
  readonly open: boolean;
  readonly control: HTMLElement | null;
  readonly searchable: boolean;
  readonly interactive: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly severity: Severity | null;
  readonly loading: boolean;
  readonly density: Density;
  readonly prefix: ReactNode;
  readonly prefixId: string;
  readonly suffix: ReactNode;
  readonly suffixId: string;
  readonly listId: string;
  readonly strings: FormsMessages;
  /** Clears the value; `null` while the clear button does not show. */
  readonly onClear: ((nativeEvent: Event) => void) | null;
  readonly chips: readonly Chip[];
  /** The chips keep to one line: focus is outside the select. */
  readonly collapsed: boolean;
  readonly maxChips: number | undefined;
  readonly onRemoveChip: (chip: Chip, nativeEvent: Event) => void;
  readonly chipList: Ref<ChipListHandle>;
  /** The control: `SelectSearchBox` or `SelectButton`. */
  readonly children: ReactNode;
}

/**
 * A select's box: the chips, then the control, then the clear button and
 * the chevron. The box is what the popup opens beside, and a press on it
 * beside the control is a press on the control.
 */
function SelectBox({
  popup,
  open,
  control,
  searchable,
  interactive,
  disabled,
  readOnly,
  severity,
  loading,
  density,
  prefix,
  prefixId,
  suffix,
  suffixId,
  listId,
  strings,
  onClear,
  chips,
  collapsed,
  maxChips,
  onRemoveChip,
  chipList,
  children,
}: SelectBoxProps) {
  /** A press on the box beside the control (the chevron, the chips' gaps): as a press on it. */
  function pressBox(event: ReactMouseEvent): void {
    if (event.button !== 0 || disabled) {
      return;
    }
    event.preventDefault();
    control?.focus();
    if (interactive && (!searchable || !open)) {
      popup.toggle();
    }
  }

  return (
    <ControlBox
      boxRef={popup.setAnchor}
      severity={severity}
      disabled={disabled}
      readOnly={readOnly}
      loading={loading}
      density={density}
      prefix={prefix}
      prefixId={prefixId}
      suffix={suffix}
      suffixId={suffixId}
      clear={
        onClear === null
          ? null
          : {
              label: strings.clear,
              onClear: (event) => {
                onClear(event.nativeEvent);
              },
            }
      }
      end={
        <SelectChevron
          searchable={searchable}
          open={open}
          listId={listId}
          label={strings.showOptions}
          interactive={interactive}
          onToggle={() => {
            control?.focus();
            popup.toggle();
          }}
          onPress={pressBox}
        />
      }
    >
      {chips.length > 0 && (
        <ChipList
          chips={chips}
          collapsed={collapsed}
          maxChips={maxChips}
          readOnly={!interactive}
          strings={strings}
          onRemove={onRemoveChip}
          onExit={() => {
            control?.focus();
          }}
          onPress={pressBox}
          handle={chipList}
        />
      )}
      {children}
    </ControlBox>
  );
}

/** What a select's trigger draws from. */
export interface SelectTriggerProps<
  K extends OptionKey,
  T,
  V,
  D extends object,
> {
  readonly choice: ChoiceField<V, D>;
  readonly popup: PickerPopup;
  readonly open: boolean;
  /** The active row: Enter on free text with none closes the list. */
  readonly active: number | null;
  readonly searchable: boolean;
  /** The search box's text is the field's own: no validity carrier. */
  readonly searchText: boolean;
  readonly customValue: boolean;
  readonly interactive: boolean;
  readonly clearable: boolean;
  /** Clears the value: the clear button, or Delete on a select-only button. */
  readonly onClear: (nativeEvent: Event) => void;
  readonly keys: readonly K[];
  readonly multiple: boolean;
  readonly renderValue:
    ((options: readonly ChoiceOption<K, T>[]) => ReactNode) | undefined;
  readonly placeholder: string | undefined;
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  readonly lookupOf: (key: K) => KeyLookup<ChoiceOption<K, T>>["kind"];
  readonly chips: readonly Chip[];
  /** The chips keep to one line: focus is outside the select. */
  readonly collapsed: boolean;
  readonly maxChips: number | undefined;
  readonly onRemoveChip: (chip: Chip, nativeEvent: Event) => void;
  readonly chipList: Ref<ChipListHandle>;
  readonly loading: boolean;
  readonly density: Density;
  readonly prefix: ReactNode;
  readonly suffix: ReactNode;
  readonly autoFocus: boolean | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby": string | undefined;
  /** The id of the messages the select shows itself. */
  readonly ownMessagesId: string | undefined;
  readonly listId: string;
}

/**
 * What a select draws in its box: a search box, or a select-only button
 * showing the value, with the chips, the clear button and the chevron. A
 * select-only button's errors sit on a hidden input beside it, for the
 * form to read.
 */
export function SelectTrigger<K extends OptionKey, T, V, D extends object>({
  choice,
  popup,
  open,
  active,
  searchable,
  searchText,
  customValue,
  interactive,
  clearable,
  onClear,
  keys,
  multiple,
  renderValue,
  placeholder,
  optionOf,
  lookupOf,
  chips,
  collapsed,
  maxChips,
  onRemoveChip,
  chipList,
  loading,
  density,
  prefix,
  suffix,
  autoFocus,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ownMessagesId,
  listId,
}: SelectTriggerProps<K, T, V, D>) {
  const {
    strings,
    controlId,
    control,
    text,
    disabled,
    readOnly,
    required,
    invalid,
    severity,
    describedBy,
    setControl,
    setCarrier,
  } = choice;
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  const resolving = keys.some((key) => lookupOf(key) === "resolving");

  function onKeyDown(event: ReactKeyboardEvent): void {
    if (
      event.key === "Delete" &&
      !searchable &&
      clearable &&
      interactive &&
      !open &&
      keys.length > 0
    ) {
      event.preventDefault();
      onClear(event.nativeEvent);
    }
    // Free text read by the pipeline's Enter: the list closes on it.
    if (event.key === "Enter" && customValue && open && active === null) {
      popup.close("picker");
    }
  }

  const controlProps: SelectControlElementProps = {
    attributes: {
      id: controlId,
      disabled: disabled,
      autoFocus,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": joinIds(
        hasNode(prefix) && prefixId,
        hasNode(suffix) && suffixId,
        describedBy,
        ownMessagesId,
        ariaDescribedBy,
      ),
      "aria-required": required || undefined,
      "aria-invalid": invalid || undefined,
      "aria-busy": loading || resolving || undefined,
    },
    controlRef: setControl,
    readOnly: readOnly,
    onKeyDown,
  };

  return (
    <>
      <SelectBox
        popup={popup}
        open={open}
        control={control}
        searchable={searchable}
        interactive={interactive}
        disabled={disabled}
        readOnly={readOnly}
        severity={severity}
        loading={loading}
        density={density}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        listId={listId}
        strings={strings}
        onClear={clearable && interactive && keys.length > 0 ? onClear : null}
        chips={chips}
        collapsed={collapsed}
        maxChips={maxChips}
        onRemoveChip={onRemoveChip}
        chipList={chipList}
      >
        {searchable ? (
          <SelectSearchBox
            {...controlProps}
            placeholder={chips.length > 0 ? undefined : placeholder}
            defaultValue={searchText ? text : ""}
          />
        ) : (
          <SelectButton {...controlProps}>
            <ChosenValue
              keys={keys}
              multiple={multiple}
              renderValue={renderValue}
              placeholder={placeholder}
              text={text}
              optionOf={optionOf}
              lookupOf={lookupOf}
              strings={strings}
            />
          </SelectButton>
        )}
      </SelectBox>
      {!searchText && (
        <input
          ref={setCarrier}
          className="gridkit-forms-sr-only"
          data-gridkit-forms-validity=""
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          readOnly={readOnly}
        />
      )}
    </>
  );
}

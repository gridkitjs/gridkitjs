import type { FormsMessages, Severity } from "@gridkitjs/forms-core";
import type { MouseEvent as ReactMouseEvent, ReactNode, Ref } from "react";
import { classNames } from "../field/parts";
import type { PickerPopup } from "../picker/usePickerPopup";
import type { Density } from "../settings";
import { ChevronDownIcon, ControlBox, keepFocus } from "../text/parts";
import { ChipList, type Chip, type ChipListHandle } from "./ChipList";

/**
 * The chevron at the end of a choice input's box. Beside a text box it is
 * a button of its own that toggles the list; beside a select-only button
 * it only passes a press to the control.
 */
function ChoiceChevron({
  editable,
  open,
  listId,
  label,
  interactive,
  onToggle,
  onPress,
}: {
  readonly editable: boolean;
  readonly open: boolean;
  readonly listId: string;
  readonly label: string;
  readonly interactive: boolean;
  readonly onToggle: () => void;
  readonly onPress: (event: ReactMouseEvent) => void;
}) {
  if (!editable) {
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

/** What a choice input's box draws from. */
export interface ChoiceBoxProps {
  readonly popup: PickerPopup;
  readonly open: boolean;
  readonly control: HTMLElement | null;
  /** The control is a text box, not a select-only button. */
  readonly editable: boolean;
  /** A list can open: without one the box has no chevron. */
  readonly hasPopup: boolean;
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
  /** The name of the chips' list. */
  readonly chipsLabel: string;
  /** The chips keep to one line: focus is outside the input. */
  readonly collapsed: boolean;
  readonly maxChips: number | undefined;
  readonly onRemoveChip: (chip: Chip, nativeEvent: Event) => void;
  readonly chipList: Ref<ChipListHandle>;
  /** A button of the input's own after the chevron: a lookup's picker button. */
  readonly button?: ReactNode;
  /** The control: a text box or a select-only button. */
  readonly children: ReactNode;
}

/**
 * A choice input's box: the chips, then the control, then the clear button,
 * the chevron and the input's own button. The box is what the popup opens beside, and a press on
 * it beside the control is a press on the control.
 */
export function ChoiceBox({
  popup,
  open,
  control,
  editable,
  hasPopup,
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
  chipsLabel,
  collapsed,
  maxChips,
  onRemoveChip,
  chipList,
  button,
  children,
}: ChoiceBoxProps) {
  /** A press on the box beside the control (the chevron, the chips' gaps): as a press on it. */
  function pressBox(event: ReactMouseEvent): void {
    if (event.button !== 0 || disabled) {
      return;
    }
    event.preventDefault();
    control?.focus();
    if (interactive && hasPopup && (!editable || !open)) {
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
        <>
          {hasPopup && (
            <ChoiceChevron
              editable={editable}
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
          )}
          {button}
        </>
      }
    >
      {chips.length > 0 && (
        <ChipList
          chips={chips}
          label={chipsLabel}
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

import type { FormsMessages, OptionKey } from "@gridkitjs/forms-core";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefCallback,
} from "react";
import type { Chip } from "../choice/ChipList";
import { ChoiceBox } from "../choice/ChoiceBox";
import type { ChoiceField } from "../choice/useChoiceField";
import type { MultipleChoice } from "../choice/useMultipleChoice";
import type { PickerPopup } from "../picker/usePickerPopup";
import type { Density } from "../settings";
import { hasNode, joinIds } from "../text/parts";
import { LookupPickerButton } from "./LookupPickerDialog";

/** The picker button's part of the code box: drawn only for a lookup with a picker. */
export interface CodeBoxPicker {
  readonly open: boolean;
  readonly dialogId: string;
  readonly label: string;
  readonly onOpen: () => void;
}

/** What a lookup's code box draws from. */
export interface LookupCodeBoxProps<V, D extends object> {
  readonly choice: Omit<ChoiceField<V, D>, "setControl">;
  /** Where the code `<input>` goes: the field's `setControl`. */
  readonly controlRef: RefCallback<HTMLElement>;
  readonly popup: PickerPopup;
  readonly open: boolean;
  /** What the suggestions are: a list, or a grid in the dropdown. */
  readonly hasPopup: "listbox" | "grid";
  readonly multiple: boolean;
  readonly interactive: boolean;
  /** A code is checked or the app says it loads: the box shows its spinner. */
  readonly loading: boolean;
  /** Also the value's record loading: the code field is `aria-busy`. */
  readonly busy: boolean;
  readonly density: Density;
  readonly prefix: ReactNode;
  readonly suffix: ReactNode;
  readonly listId: string;
  readonly strings: FormsMessages;
  readonly onClear: ((nativeEvent: Event) => void) | null;
  readonly chips: readonly Chip[];
  /** The chips collapse to those that fit: focus is elsewhere. */
  readonly collapsed: boolean;
  readonly maxChips: number | undefined;
  readonly multi: Pick<
    MultipleChoice<OptionKey, unknown>,
    "removeChip" | "chipList"
  >;
  readonly picker: CodeBoxPicker | null;
  readonly placeholder: string | undefined;
  readonly autoFocus: boolean | undefined;
  /** The ids of the description values, which the code field is described by first. */
  readonly descriptionIds: readonly string[];
  readonly ownMessagesId: string | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby": string | undefined;
  readonly onKeyDownCapture: (event: ReactKeyboardEvent) => void;
  readonly onKeyDown: (event: ReactKeyboardEvent) => void;
}

/**
 * A lookup's code box: the shared choice box with its chips and clear
 * button, the code `<input>` as a combobox, and with a picker the button
 * that opens it, which F4 in the field (`aria-keyshortcuts`) opens too.
 * The input's text is forms-dom's: React gives it only its starting text.
 */
export function LookupCodeBox<V, D extends object>({
  choice,
  controlRef,
  popup,
  open,
  hasPopup,
  multiple,
  interactive,
  loading,
  busy,
  density,
  prefix,
  suffix,
  listId,
  strings,
  onClear,
  chips,
  collapsed,
  maxChips,
  multi,
  picker,
  placeholder,
  autoFocus,
  descriptionIds,
  ownMessagesId,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  onKeyDownCapture,
  onKeyDown,
}: LookupCodeBoxProps<V, D>) {
  const { controlId } = choice;
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  return (
    <ChoiceBox
      popup={popup}
      open={open}
      control={choice.control}
      editable
      hasPopup={false}
      interactive={interactive}
      disabled={choice.disabled}
      readOnly={choice.readOnly}
      severity={choice.severity}
      loading={loading}
      density={density}
      prefix={prefix}
      prefixId={prefixId}
      suffix={suffix}
      suffixId={suffixId}
      listId={listId}
      strings={strings}
      onClear={onClear}
      chips={chips}
      chipsLabel={strings.chosenList}
      collapsed={collapsed}
      maxChips={maxChips}
      onRemoveChip={multi.removeChip}
      chipList={multi.chipList}
      button={
        picker !== null && (
          <LookupPickerButton
            open={picker.open}
            dialogId={picker.dialogId}
            label={picker.label}
            disabled={!interactive}
            onOpen={picker.onOpen}
          />
        )
      }
    >
      <input
        ref={controlRef}
        id={controlId}
        className="gridkit-forms-lookup-code"
        role="combobox"
        // The markup's starting point, before the combobox attaches and
        // keeps it current; React never writes it again.
        aria-expanded={false}
        type="text"
        aria-autocomplete="list"
        aria-haspopup={hasPopup}
        autoComplete="off"
        disabled={choice.disabled}
        readOnly={choice.readOnly}
        autoFocus={autoFocus}
        placeholder={chips.length > 0 ? undefined : placeholder}
        defaultValue={multiple ? "" : choice.text}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={joinIds(
          ...descriptionIds,
          hasNode(prefix) && prefixId,
          hasNode(suffix) && suffixId,
          choice.describedBy,
          ownMessagesId,
          ariaDescribedBy,
        )}
        aria-required={choice.required || undefined}
        aria-invalid={choice.invalid || undefined}
        aria-busy={busy || undefined}
        aria-keyshortcuts={picker === null ? undefined : "F4"}
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={onKeyDown}
      />
    </ChoiceBox>
  );
}

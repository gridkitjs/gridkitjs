import {
  sameKey,
  type FieldController,
  type ChoiceOption,
  type HighlightChangeEvent,
  type PopupCloseReason,
  type PopupOpenChange,
  type PopupOpenReason,
} from "@gridkitjs/forms-core";
import type { AttachedListbox, ListboxActivation } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { useHandleBasics, type HandleBasics } from "../inputHandle";
import { usePickerPopup, type PickerPopup } from "../picker/usePickerPopup";
import type { ChoiceHandle } from "./selectProps";
import type { ChoiceField } from "./useChoiceField";

/** What `useChoicePopup` reads, on every render. */
export interface ChoicePopupOptions<O extends ChoiceOption> {
  readonly enabled: boolean;
  readonly onOpenChange: ((change: PopupOpenChange) => void) | undefined;
  readonly onHighlightChange:
    ((event: HighlightChangeEvent<O, Event>) => void) | undefined;
  /** The popup is opening, before `onOpenChange` hears it. */
  readonly onOpening: (reason: PopupOpenReason) => void;
  /** The popup opened, after `onOpenChange` heard it. */
  readonly onOpened: (reason: PopupOpenReason) => void;
  /**
   * The popup closed, after `onOpenChange` heard it, with whether the
   * value changed while it showed.
   */
  readonly onClosed: (reason: PopupCloseReason, changed: boolean) => void;
}

/** What `useChoicePopup` gives the input. */
export interface ChoicePopupState<O extends ChoiceOption> {
  readonly popup: PickerPopup;
  readonly open: boolean;
  /** The listbox while the popup shows it, else `null`. */
  readonly listbox: AttachedListbox | null;
  readonly setListbox: (listbox: AttachedListbox | null) => void;
  /** The active row. */
  readonly active: number | null;
  /** The active row moved, onto `option` or a row that is not one. */
  readonly onActiveChange: (
    row: number | null,
    option: O | null,
    by: ListboxActivation,
  ) => void;
  /** Whether the popup shows now, between renders. */
  readonly isOpen: () => boolean;
  /** The value changed while the popup shows. */
  readonly markChanged: () => void;
}

/**
 * A choice input's list popup: `usePickerPopup` in `"list"` mode, the
 * listbox it shows and its active row, telling `onHighlightChange` each
 * new option made active. Closing drops the listbox and the active row.
 */
export function useChoicePopup<O extends ChoiceOption>({
  enabled,
  onOpenChange,
  onHighlightChange,
  onOpening,
  onOpened,
  onClosed,
}: ChoicePopupOptions<O>): ChoicePopupState<O> {
  const [listbox, setListbox] = useState<AttachedListbox | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const opened = useRef(false);
  const changed = useRef(false);
  const highlighted = useRef<O | null>(null);

  const popup = usePickerPopup({
    mode: "list",
    enabled,
    onOpenChange: (change) => {
      if (change.open) {
        opened.current = true;
        changed.current = false;
        onOpening(change.reason);
        onOpenChange?.(change);
        onOpened(change.reason);
        return;
      }
      onOpenChange?.(change);
      opened.current = false;
      setListbox(null);
      setActive(null);
      highlighted.current = null;
      onClosed(change.reason, changed.current);
      changed.current = false;
    },
  });
  const open = popup.state.kind === "open";

  const onActiveChange = (
    row: number | null,
    option: O | null,
    by: ListboxActivation,
  ): void => {
    setActive(row);
    const previousOption = highlighted.current;
    if (
      option === previousOption ||
      (option !== null &&
        previousOption !== null &&
        sameKey(option.value, previousOption.value))
    ) {
      return;
    }
    highlighted.current = option;
    onHighlightChange?.({
      option,
      previousOption,
      by: by === "list" ? "typing" : by,
      nativeEvent: null,
    });
  };
  const isOpen = useCallback(() => opened.current, []);
  const markChanged = useCallback(() => {
    changed.current = true;
  }, []);

  return {
    popup,
    open,
    listbox: open ? listbox : null,
    setListbox,
    active,
    onActiveChange,
    isOpen,
    markChanged,
  };
}

/**
 * A choice input's handle: what every input's does, opening and closing
 * the popup, and reloading the source through `reload`.
 */
export function choiceHandle<V, D extends object>(
  control: HTMLElement | null,
  controller: FieldController<V, D, Event>,
  basics: HandleBasics<V>,
  popup: Pick<PickerPopup, "open" | "close">,
  source: { readonly invalidate: () => void },
): ChoiceHandle<V> {
  return {
    element: control,
    focus: (focusOptions) => {
      basics.focus(control, focusOptions);
    },
    blur: () => {
      control?.blur();
    },
    getValue: () => controller.getState().value,
    getText: controller.getText,
    setValue: controller.setValue,
    reset: controller.reset,
    revealMessages: controller.reveal,
    getError: basics.getError,
    restart: basics.restart,
    open: () => {
      control?.focus();
      popup.open("button");
    },
    close: () => {
      popup.close("button");
    },
    reload: () => {
      source.invalidate();
    },
  };
}

/** What a choice input's handle reads of its field. */
export type HandleField<V, D extends object> = Pick<
  ChoiceField<V, D>,
  "control" | "controller" | "disabled" | "strings"
>;

/** `choiceHandle` as the input's `handleRef`. */
export function useChoiceHandle<V, D extends object>(
  handleRef: Ref<ChoiceHandle<V>> | undefined,
  { control, controller, disabled, strings }: HandleField<V, D>,
  popup: PickerPopup,
  source: { readonly invalidate: () => void },
): void {
  const { open, close } = popup;
  const basics = useHandleBasics(controller, disabled, strings.lookupChecking);
  useImperativeHandle(
    handleRef,
    () => choiceHandle(control, controller, basics, { open, close }, source),
    [control, controller, basics, open, close, source],
  );
}

import type { PopupCloseReason, PopupOpenChange } from "@gridkitjs/forms-core";
import { useCallback, useRef, type ReactNode, type RefCallback } from "react";
import { fieldFocusTarget, openerOf } from "../date/segmentParts";
import type { SegmentsPicker } from "../date/useSegmentedInput";
import { PickerButton, PickerPopup } from "./PickerPopup";
import {
  usePickerPopup,
  type PickerPopup as PopupState,
} from "./usePickerPopup";

/** What chose a value in a picker popup: the picker itself, or one of a range's presets. */
export type PickSource = "picker" | "preset";

/** What a segmented input's picker content is given while its popup is open. */
export interface PickerContext<V> {
  /** The field's value now. */
  readonly value: V | null;
  /** The popup's `id`, a prefix for the content's own ids. */
  readonly id: string;
  /** Chooses `value` whole and commits it: the change and commit events with `source` and `trigger` `source`, `"picker"` by default. */
  readonly pick: (
    value: V | null,
    nativeEvent: Event,
    source?: PickSource,
  ) => void;
  /** Closes the popup; after a pick, with `"picker"`. Focus goes back to what opened it. */
  readonly close: (reason: PopupCloseReason) => void;
  /** What Escape does before it closes the popup; see `PickerPopup.setEscapeHandler`. */
  readonly setEscapeHandler: (handler: (() => boolean) | null) => void;
}

/**
 * A segmented input's picker: the button in its box, after the segments,
 * that opens a popup (as F4 and Alt+ArrowDown in a segment do), and what
 * the popup draws. The popup counts as inside the field, so opening it
 * neither commits nor blurs it.
 */
export interface SegmentedPicker<V> {
  /** The button's and the popup's name: "Choose date". */
  readonly label: string;
  readonly icon: ReactNode;
  /** The button's class beside `gridkit-forms-picker-button`: `gridkit-forms-calendar-button`. */
  readonly buttonClassName: string;
  /** The popup's class beside `gridkit-forms-picker-popup`: `gridkit-forms-calendar-popup`. */
  readonly popupClassName: string;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** Where focus goes in the popup as it opens; its first control by default. */
  readonly initialFocus?:
    ((panel: HTMLElement) => HTMLElement | null) | undefined;
  /**
   * Whether Tab leaves the popup at its ends: Tab from its last stop goes
   * on to the button, Shift+Tab from its first back to the segments, and
   * either closes it (`"blur"`). Without, Tab stays inside it.
   */
  readonly tabOut?: boolean | undefined;
  /** The popup's content, drawn while it is open. */
  readonly content: (context: PickerContext<V>) => ReactNode;
}

/** What `useFieldPicker` gives the field that draws the picker. */
export interface FieldPicker<V> {
  readonly popup: PopupState;
  /** The field's box, which the popup opens beside and hands focus back into. */
  readonly setBox: RefCallback<HTMLDivElement>;
  /** For the segments: F4 and Alt+ArrowDown open the popup, and focus in it stays in the field. */
  readonly segments: SegmentsPicker | undefined;
  /** The button in the box, or nothing without a picker. */
  readonly button: (popupId: string, disabled: boolean) => ReactNode;
  /** The popup with its content while it is open, or nothing. */
  readonly popupElement: (
    popupId: string,
    value: V | null,
    pick: PickerContext<V>["pick"],
  ) => ReactNode;
}

/**
 * The picker of a field typed in segments, with its popup held by
 * `usePickerPopup` while `enabled`: focus goes back to the button when the
 * button opened it, else to the segment a key was pressed in.
 */
export function useFieldPicker<V>(
  picker: SegmentedPicker<V> | undefined,
  enabled: boolean,
): FieldPicker<V> {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const popup = usePickerPopup({
    enabled: picker !== undefined && enabled,
    onOpenChange: picker?.onOpenChange,
    returnFocusTo: (box, openedBy) =>
      openerOf(box, openedBy, buttonRef.current),
    initialFocus: picker?.initialFocus,
  });
  const { setAnchor } = popup;
  const setBox = useCallback(
    (box: HTMLDivElement | null) => {
      boxRef.current = box;
      setAnchor(box);
    },
    [setAnchor],
  );
  // Tab goes on to the button; Shift+Tab back to the segments, which a
  // popup opened from a segment already returns to.
  const tabOutTarget = (backward: boolean): HTMLElement | null => {
    if (!backward) {
      return buttonRef.current;
    }
    const openedByButton =
      popup.state.kind === "open" && popup.state.openedBy === "button";
    return openedByButton && boxRef.current !== null
      ? fieldFocusTarget(boxRef.current)
      : null;
  };

  return {
    popup,
    setBox,
    segments:
      picker === undefined
        ? undefined
        : {
            onOpen: () => {
              popup.open("keyboard");
            },
            isInside: popup.isInside,
          },
    button: (popupId, disabled) =>
      picker !== undefined && (
        <PickerButton
          buttonRef={buttonRef}
          picker={popup}
          popupId={popupId}
          label={picker.label}
          className={picker.buttonClassName}
          disabled={disabled}
          icon={picker.icon}
        />
      ),
    popupElement: (popupId, value, pick) =>
      picker !== undefined && (
        <PickerPopup
          picker={popup}
          id={popupId}
          label={picker.label}
          className={picker.popupClassName}
          onTabOut={
            picker.tabOut === true
              ? (backward) => {
                  popup.close("blur", tabOutTarget(backward) ?? undefined);
                }
              : undefined
          }
        >
          {picker.content({
            value,
            id: popupId,
            pick,
            close: popup.close,
            setEscapeHandler: popup.setEscapeHandler,
          })}
        </PickerPopup>
      ),
  };
}

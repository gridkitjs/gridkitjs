import type { KeyboardEvent, ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import { classNames } from "../field/parts";
import { keepFocus } from "../text/parts";
import type { PickerPopup as PickerPopupState } from "./usePickerPopup";

/** What Tab stops on in `panel`, in document order. */
function tabStops(panel: HTMLElement): HTMLElement[] {
  return Array.from(
    panel.querySelectorAll<HTMLElement>("button, input, [tabindex]"),
  ).filter((element) => element.tabIndex >= 0 && !element.matches(":disabled"));
}

/**
 * A field's picker popup, portalled into `document.body` so no scrolling
 * ancestor clips it, while it is open: a modal dialog named `label`,
 * in the field's colour scheme and `dir`. `usePickerPopup` places it
 * and moves focus in. Tab stays inside it, unless `onTabOut` is given:
 * then Tab from its last stop, or Shift+Tab from its first, calls that
 * instead.
 */
export function PickerPopup({
  picker,
  id,
  label,
  className,
  onTabOut,
  children,
}: {
  readonly picker: PickerPopupState;
  readonly id: string;
  readonly label: string;
  /** The popup's own class beside `gridkit-forms-picker-popup`: `gridkit-forms-calendar-popup`. */
  readonly className: string;
  readonly onTabOut?: ((backward: boolean) => void) | undefined;
  readonly children: ReactNode;
}) {
  const { scope, state, setPanel } = picker;
  if (state.kind !== "open" || scope === null) {
    return null;
  }
  // In the capture phase, so it runs before the overlay's focus trap on the panel.
  const onKeyDownCapture =
    onTabOut === undefined
      ? undefined
      : (event: KeyboardEvent<HTMLElement>) => {
          if (
            event.key !== "Tab" ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
          ) {
            return;
          }
          const stops = tabStops(event.currentTarget);
          const edge = event.shiftKey ? stops[0] : stops.at(-1);
          if (edge !== undefined && edge === event.target) {
            event.preventDefault();
            onTabOut(event.shiftKey);
          }
        };
  return createPortal(
    <div
      ref={setPanel}
      id={id}
      className={classNames(
        "gridkit-forms-picker-popup",
        className,
        scope.scheme !== null && `is-${scope.scheme}`,
      )}
      dir={scope.direction}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onKeyDownCapture={onKeyDownCapture}
    >
      {children}
    </div>,
    document.body,
  );
}

/**
 * The button in a field's box that opens its picker popup and closes it
 * again. A press leaves focus where it is, so the field does not blur;
 * the popup it opens hands focus back to it as it closes.
 */
export function PickerButton({
  picker,
  popupId,
  label,
  className,
  disabled,
  icon,
  buttonRef,
}: {
  readonly picker: PickerPopupState;
  readonly popupId: string;
  readonly buttonRef?: Ref<HTMLButtonElement> | undefined;
  readonly label: string;
  /** The button's own class beside `gridkit-forms-picker-button`: `gridkit-forms-calendar-button`. */
  readonly className: string;
  readonly disabled: boolean;
  readonly icon: ReactNode;
}) {
  const open = picker.state.kind === "open";
  return (
    <button
      ref={buttonRef}
      type="button"
      className={classNames(
        "gridkit-forms-picker-button",
        className,
        open && "is-open",
      )}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? popupId : undefined}
      disabled={disabled}
      onMouseDown={keepFocus}
      onClick={picker.toggle}
    >
      {icon}
    </button>
  );
}

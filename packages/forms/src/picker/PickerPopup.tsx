import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { classNames } from "../field/parts";
import { keepFocus } from "../text/parts";
import type { PickerPopup as PickerPopupState } from "./usePickerPopup";

/**
 * A field's picker popup, portalled into `document.body` so no scrolling
 * ancestor clips it, while it is open: a modal dialog named `label`,
 * in the field's colour scheme and `dir`. `usePickerPopup` places it
 * and moves focus in.
 */
export function PickerPopup({
  picker,
  id,
  label,
  className,
  children,
}: {
  readonly picker: PickerPopupState;
  readonly id: string;
  readonly label: string;
  /** The popup's own class beside `gridkit-forms-picker-popup`: `gridkit-forms-calendar-popup`. */
  readonly className: string;
  readonly children: ReactNode;
}) {
  const { scope, state, setPanel } = picker;
  if (state.kind !== "open" || scope === null) {
    return null;
  }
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
    >
      {children}
    </div>,
    document.body,
  );
}

/**
 * The button in a field's box that opens its picker popup and closes it
 * again. A press keeps focus in the field, so the popup hands focus back
 * to the segment the user was in.
 */
export function PickerButton({
  picker,
  popupId,
  label,
  className,
  disabled,
  icon,
}: {
  readonly picker: PickerPopupState;
  readonly popupId: string;
  readonly label: string;
  /** The button's own class beside `gridkit-forms-picker-button`: `gridkit-forms-calendar-button`. */
  readonly className: string;
  readonly disabled: boolean;
  readonly icon: ReactNode;
}) {
  const open = picker.state.kind === "open";
  return (
    <button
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

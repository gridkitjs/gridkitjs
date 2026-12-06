import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { classNames } from "../field/parts";
import type { PickerPopup } from "../picker/usePickerPopup";

/**
 * A choice input's popup, portalled into `document.body` so no scrolling
 * ancestor clips it, while it is open: a plain panel, in the field's colour
 * scheme and `dir`, around the `role="listbox"` that is the popup itself.
 * `usePickerPopup`, in `"list"` mode, places it and leaves focus in the
 * field.
 */
export function ChoicePopup({
  picker,
  className,
  children,
}: {
  readonly picker: PickerPopup;
  /** The popup's own class beside `gridkit-forms-picker-popup`, such as `gridkit-forms-select-popup`. */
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
      className={classNames(
        "gridkit-forms-picker-popup",
        className,
        scope.scheme !== null && `is-${scope.scheme}`,
      )}
      dir={scope.direction}
    >
      {children}
    </div>,
    document.body,
  );
}

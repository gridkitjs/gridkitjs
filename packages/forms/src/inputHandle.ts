import { fieldError, type FieldController } from "@gridkitjs/forms-core";
import { useMemo } from "react";
import { useFormContext } from "./form/formContext";

/** What a handle reads and restarts of its field: a field's controller, or a composite's. */
export type HandleController<V> = Pick<
  FieldController<V>,
  "getState" | "getMessages" | "restart"
>;

/** The parts of an input handle every input builds the same way from its field. */
export interface HandleBasics<V> {
  /** The error that refuses a submit now; `null` while disabled, as for the control's validity. */
  readonly getError: () => string | null;
  readonly restart: (value: V | null) => void;
  /**
   * Focuses `element`. Inside a `Form` it goes through the form, which
   * opens a collapsed `FormSection` around it first.
   */
  readonly focus: (element: HTMLElement | null, options?: FocusOptions) => void;
}

/**
 * The parts of an input's handle built from its field: `getError` reads
 * forms-core's `fieldError`, which the control's custom validity holds too,
 * with `checkingText` while a typed code is being checked.
 */
export function useHandleBasics<V>(
  controller: HandleController<V>,
  disabled: boolean,
  checkingText: string,
): HandleBasics<V> {
  const form = useFormContext();
  return useMemo(
    () => ({
      getError: () =>
        disabled
          ? null
          : fieldError(
              controller.getState(),
              controller.getMessages(),
              checkingText,
            ),
      restart: controller.restart,
      focus: (element, options) => {
        if (element === null) {
          return;
        }
        if (form === null) {
          element.focus(options);
        } else {
          form.focusControl(element, options);
        }
      },
    }),
    [controller, disabled, checkingText, form],
  );
}

import {
  defaultFormsMessages,
  fieldError,
  type FieldController,
} from "@gridkitjs/forms-core";

/** What `attachValidityCarrier` reads of the field. */
export type ValidityController = Pick<
  FieldController<unknown>,
  "getState" | "getMessages" | "subscribe"
>;

/**
 * A control's custom validity: forms-core's `fieldError`, the error that
 * refuses a submit now, or `""` for none. `checkingText` stands while the
 * field's text is being resolved.
 */
export function customValidityOf(
  controller: Pick<FieldController<unknown>, "getState" | "getMessages">,
  checkingText: string = defaultFormsMessages.lookupChecking,
): string {
  return (
    fieldError(controller.getState(), controller.getMessages(), checkingText) ??
    ""
  );
}

export interface AttachedValidityCarrier {
  /** Removes the listeners and clears the carrier's custom validity. */
  readonly detach: () => void;
}

/**
 * Makes `carrier`, a visually hidden `<input>` the renderer drew beside a
 * control that cannot take constraint validation (a `<button
 * role="combobox">`), hold the field's first error as its custom
 * validity, shown or not yet, so a plain `<form>` refuses to submit. The
 * browser, or a form, focusing the carrier to report it moves focus on to
 * `control`. The renderer gives the carrier no `name`, `tabindex="-1"`
 * and `aria-hidden="true"`, so it is neither submitted nor reached.
 */
export function attachValidityCarrier(
  carrier: HTMLInputElement,
  control: HTMLElement,
  controller: ValidityController,
): AttachedValidityCarrier {
  let customValidity = "";
  const events = new AbortController();

  function render(): void {
    const validity = customValidityOf(controller);
    if (validity !== customValidity) {
      customValidity = validity;
      carrier.setCustomValidity(validity);
    }
  }

  carrier.addEventListener(
    "focus",
    () => {
      control.focus();
    },
    { signal: events.signal },
  );
  const unsubscribe = controller.subscribe(render);
  render();

  let attached = true;
  return {
    detach() {
      if (!attached) {
        return;
      }
      attached = false;
      events.abort();
      unsubscribe();
      carrier.setCustomValidity("");
    },
  };
}

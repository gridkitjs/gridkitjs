import type { FieldController } from "@gridkitjs/forms-core";

/** What `attachFormReset` asks of the field. */
export type ResetController = Pick<FieldController<unknown>, "reset">;

export interface AttachedFormReset {
  /** Removes the listener. */
  readonly detach: () => void;
}

/**
 * Puts a field back to its default value when the form `element` belongs
 * to is reset, for a field whose value no native control holds: a list of
 * options, a group of buttons, a select-only combobox. `element` is the
 * field's place in the form, usually its hidden validity carrier. A reset
 * the app's own `reset` listener prevented changes nothing.
 */
export function attachFormReset(
  element: HTMLInputElement,
  controller: ResetController,
): AttachedFormReset {
  const events = new AbortController();

  // On the document, so the app's own listeners have had their say first.
  element.ownerDocument.addEventListener(
    "reset",
    (event) => {
      if (!event.defaultPrevented && event.target === element.form) {
        controller.reset();
      }
    },
    { signal: events.signal },
  );

  return {
    detach() {
      events.abort();
    },
  };
}

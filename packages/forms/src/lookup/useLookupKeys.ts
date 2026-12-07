import type { FieldController } from "@gridkitjs/forms-core";
import {
  useCallback,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

/** What `useLookupKeys` gives the code field. */
export interface LookupKeys {
  /** The `onKeyDownCapture` of the code field. */
  readonly onKeyDownCapture: (event: ReactKeyboardEvent) => void;
  /** The `onKeyDown` of the code field. */
  readonly onKeyDown: (event: ReactKeyboardEvent) => void;
  /** Whether the last key down in the code field was Enter. */
  readonly enterPressed: () => boolean;
}

/**
 * The keys a lookup's code field notes as they go down, before the
 * combobox and the text pipeline hear them (React's capture phase runs
 * at the root, ahead of the control's own listeners): Enter on typed text
 * reads the code and is kept from submitting the form, so only Enter on
 * the value's own code submits it.
 */
export function useLookupKeys<V, D extends object>(
  controller: FieldController<V, D, Event>,
): LookupKeys {
  const last = useRef({ enter: false, typed: false });
  const onKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent): void => {
      last.current = {
        enter: event.key === "Enter",
        typed: controller.getState().draft.kind === "text",
      };
    },
    [controller],
  );
  const onKeyDown = useCallback((event: ReactKeyboardEvent): void => {
    if (event.key === "Enter" && last.current.typed) {
      event.preventDefault();
    }
  }, []);
  const enterPressed = useCallback(() => last.current.enter, []);
  return { onKeyDownCapture, onKeyDown, enterPressed };
}

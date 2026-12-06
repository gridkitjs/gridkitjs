import type { FieldController } from "@gridkitjs/forms-core";
import { attachFocusGroup } from "@gridkitjs/forms-dom";
import { useLayoutEffect } from "react";
import { isFocused } from "./useFieldInput";

/** What `useRootFocus` tells as focus enters and leaves. */
type FocusedController = Pick<
  FieldController<unknown, object, Event>,
  "getState" | "focus" | "blur"
>;

/**
 * Focus entering `root`, an input made of several focusable parts (a
 * calendar's days, a group's radios), starts the field's edit, and leaving
 * it (forms-dom's focus group) ends it, so `onFocus` and `onBlur` fire once
 * for the whole input. A focused part can leave the page as the input
 * redraws, which moves focus nowhere until the input focuses another;
 * focus is only gone once it has not come back by then. Attached in a
 * layout effect that detaches it.
 */
export function useRootFocus(
  root: HTMLElement | null,
  controller: FocusedController,
): void {
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!isFocused(controller.getState().phase)) {
        controller.focus(event);
      }
    };
    root.addEventListener("focusin", onFocusIn);
    const group = attachFocusGroup(root, {
      onLeave: (_by, nativeEvent) => {
        queueMicrotask(() => {
          if (!root.contains(root.ownerDocument.activeElement)) {
            controller.blur(nativeEvent);
          }
        });
      },
    });
    return () => {
      root.removeEventListener("focusin", onFocusIn);
      group.detach();
    };
  }, [root, controller]);
}

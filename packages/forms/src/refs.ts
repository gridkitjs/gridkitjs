import { useCallback, type Ref, type RefCallback } from "react";

/** Points `ref` at `element`, and returns what lets go of it again. */
export function setRef<T>(
  ref: Ref<T> | undefined,
  element: T,
): (() => void) | null {
  if (typeof ref === "function") {
    const cleanup = ref(element);
    return typeof cleanup === "function"
      ? cleanup
      : () => {
          ref(null);
        };
  }
  if (ref === undefined || ref === null) {
    return null;
  }
  ref.current = element;
  return () => {
    ref.current = null;
  };
}

/**
 * An app's `ref` to an `<input>`, as the ref of a control typed as any
 * element: pointed at the element when it is an input.
 */
export function useInputRef(
  ref: Ref<HTMLInputElement> | undefined,
): RefCallback<HTMLElement> {
  return useCallback(
    (element: HTMLElement) => {
      const release =
        element instanceof HTMLInputElement ? setRef(ref, element) : null;
      return () => {
        release?.();
      };
    },
    [ref],
  );
}

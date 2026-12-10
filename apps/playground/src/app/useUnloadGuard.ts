import { useEffect } from "react";

/**
 * While `dirty`, closing or reloading the tab asks the browser's own
 * question, as the forms unsaved-changes-guard recipe does. Moves inside
 * the page ask through the panel's own confirm instead of `window.confirm`.
 */
export function useUnloadGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty]);
}

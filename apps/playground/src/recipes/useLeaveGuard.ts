import { useCallback, useEffect } from "react";

const question = "Leave this form? Your changes are not saved.";

/**
 * Guards a form with unsaved changes: closing or reloading the tab asks
 * the browser's own question, and `confirmLeave()` asks before the app
 * navigates away, returning whether to go.
 */
export function useLeaveGuard(dirty: boolean) {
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

  return useCallback(() => !dirty || window.confirm(question), [dirty]);
}

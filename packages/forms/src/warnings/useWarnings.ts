import { useEffect, useState } from "react";
import { makeWarningStore, type WarningStore } from "./warningStore";

/**
 * A warning store for the component's lifetime, for a form with no form
 * library: made once, and destroyed on unmount.
 */
export function useWarnings(): WarningStore {
  const [store] = useState(makeWarningStore);
  useEffect(
    () => () => {
      store.destroy();
    },
    [store],
  );
  return store;
}

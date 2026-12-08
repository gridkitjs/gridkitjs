import {
  warningStoreFor,
  type FieldWarnings,
  type WarningStore,
} from "@gridkitjs/forms";
import type { AnyFormApi } from "@tanstack/react-form";
import { useMemo, useSyncExternalStore } from "react";

/** A form's warnings, as `useFormWarnings` gives them. */
export interface FormWarnings {
  /** The fields showing a warning, in the order they registered; re-rendered on change. */
  readonly list: readonly FieldWarnings[];
  /**
   * The form's warning store: `await store.check()` at submit runs every
   * field's rules, a value never committed included, and resolves with
   * what they found.
   */
  readonly store: WarningStore;
}

/**
 * The warning store of a TanStack Form form, keyed by its store: `useForm`
 * returns a copy of the form, and the store is the one object every copy
 * holds.
 */
export function warningStoreOf(form: AnyFormApi): WarningStore {
  return warningStoreFor(form.store);
}

/**
 * The warnings of a TanStack Form form, the one `useForm` returned, which
 * its fields' `warn` rules report. A warning never blocks the submit; the
 * library never sees one.
 */
export function useFormWarnings(form: AnyFormApi): FormWarnings {
  const store = warningStoreOf(form);
  const list = useSyncExternalStore(store.subscribe, store.list, store.list);
  return useMemo(() => ({ list, store }), [list, store]);
}

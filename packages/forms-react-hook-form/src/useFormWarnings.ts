import {
  warningStoreFor,
  type FieldWarnings,
  type WarningStore,
} from "@gridkitjs/forms";
import { useMemo, useSyncExternalStore } from "react";
import {
  useFormContext,
  type Control,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";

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
 * The form's `control`: the one given, else the `FormProvider`'s, as
 * `useController` finds it.
 */
export function useFormControl<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues,
>(
  control: Control<TFieldValues, TContext, TTransformedValues> | undefined,
): Control<TFieldValues, TContext, TTransformedValues> | undefined {
  const context = useFormContext<
    TFieldValues,
    TContext,
    TTransformedValues
  >() as UseFormReturn<TFieldValues, TContext, TTransformedValues> | null;
  return control ?? context?.control;
}

/**
 * The warnings of a react-hook-form form, which its fields' `warn` rules
 * report: `control` from `useForm`, or the form of the `FormProvider`
 * around the component. A warning never blocks the submit; the library
 * never sees one.
 */
export function useFormWarnings<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>(control?: Control<TFieldValues, TContext, TTransformedValues>): FormWarnings {
  const found = useFormControl(control);
  if (found === undefined) {
    throw new Error(
      "@gridkitjs/forms-react-hook-form: useFormWarnings needs `control`, or a FormProvider around it.",
    );
  }
  const store = warningStoreFor(found);
  const list = useSyncExternalStore(store.subscribe, store.list, store.list);
  return useMemo(() => ({ list, store }), [list, store]);
}

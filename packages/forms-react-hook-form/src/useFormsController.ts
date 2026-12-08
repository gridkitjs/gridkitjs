import {
  useFieldBinding,
  useInputCheck,
  warningStoreFor,
  type BindingOptions,
  type BoundInputProps,
  type InputHandle,
} from "@gridkitjs/forms";
import { useCallback, useEffect, type ReactNode, type Ref } from "react";
import {
  get,
  useController,
  type ControllerFieldState,
  type FieldPath,
  type FieldPathValue,
  type FieldValues,
  type RefCallBack,
  type UseControllerProps,
  type UseFormStateReturn,
} from "react-hook-form";
import { warnUnwrappedResolver } from "./dev";
import { withInputRule } from "./inputRule";
import { revalidateEvent } from "./revalidate";
import { useFormControl } from "./useFormWarnings";

/**
 * `useController`'s props, plus how the input binds. `warn` rules read
 * the form's values, as `getValues()` gives them.
 */
export type UseFormsControllerProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
> = UseControllerProps<TFieldValues, TName, TTransformedValues> &
  BindingOptions<
    NonNullable<FieldPathValue<TFieldValues, TName>>,
    TFieldValues
  >;

/** What `useFormsController` gives: the input's props and the field's state. */
export interface UseFormsControllerReturn<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> {
  /** Spread onto any forms input whose value is the field's. */
  readonly props: BoundInputProps<
    NonNullable<FieldPathValue<TFieldValues, TName>>
  >;
  readonly fieldState: ControllerFieldState;
  readonly formState: UseFormStateReturn<TFieldValues>;
}

/** Points `ref` at `value`, and returns what lets go of it again. */
function pointRef<T>(ref: Ref<T> | undefined, value: T): () => void {
  if (typeof ref === "function") {
    const cleanup = ref(value);
    return typeof cleanup === "function"
      ? cleanup
      : () => {
          ref(null);
        };
  }
  if (ref !== null && ref !== undefined) {
    ref.current = value;
    return () => {
      ref.current = null;
    };
  }
  return () => undefined;
}

/**
 * The input's handle for react-hook-form's `field.ref`, which focuses it
 * for `shouldFocusError`, and for the app's own `handleRef`.
 */
function useHandleRef<V>(
  fieldRef: RefCallBack,
  appRef: Ref<InputHandle<V>> | undefined,
): Ref<InputHandle<V>> {
  return useCallback(
    (handle: InputHandle<V>) => {
      fieldRef(handle);
      return pointRef(appRef, handle);
    },
    [fieldRef, appRef],
  );
}

/**
 * Binds one forms input to a field of a react-hook-form form, through
 * `useController`. The input's own error (text it cannot read, a code
 * still being checked, its own rules) runs as the field's first rule,
 * under `INPUT_RULE`, so it blocks the submit; with a resolver, wrap it
 * in `withInputErrors` for the same.
 */
export function useFormsController<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
>(
  props: UseFormsControllerProps<TFieldValues, TName, TTransformedValues>,
): UseFormsControllerReturn<TFieldValues, TName> {
  type V = NonNullable<FieldPathValue<TFieldValues, TName>>;
  const {
    updateOn,
    onChange,
    onCommit,
    onBlur,
    onValidate,
    message,
    handleRef,
    warn,
    warnOn,
    ...controllerProps
  } = props;
  const check = useInputCheck();
  const { field, fieldState, formState } = useController<
    TFieldValues,
    TName,
    TTransformedValues
  >({
    ...controllerProps,
    rules: withInputRule(controllerProps.rules, check),
  });

  const control = useFormControl(controllerProps.control);
  useEffect(() => {
    if (control !== undefined) {
      warnUnwrappedResolver(control);
    }
  }, [control]);

  const boundRef = useHandleRef<Readonly<V>>(field.ref, handleRef);
  const bound = useFieldBinding<V, TFieldValues>({
    updateOn,
    onChange,
    onCommit,
    onBlur,
    onValidate,
    message,
    handleRef: boundRef,
    warn,
    warnOn,
    warnings: control === undefined ? undefined : warningStoreFor(control),
    // What `getValues()` reads once the form is mounted.
    values: () => control?._formValues as TFieldValues,
    check,
    name: field.name,
    value: field.value,
    setValue: field.onChange,
    markBlurred: field.onBlur,
    revalidate: () => {
      if (control === undefined) {
        return;
      }
      const event = revalidateEvent(control._options, formState.isSubmitted);
      if (event === "change") {
        // The form's value, not this render's `field.value`: an input
        // revalidates in the same event as the change it just handed over.
        field.onChange(get(control._formValues, field.name));
      } else if (event === "blur") {
        field.onBlur();
      }
    },
    errors: [fieldState.error],
    errorTiming: "library",
    touched: fieldState.isTouched,
    blurred: fieldState.isTouched,
    dirty: fieldState.isDirty,
    submitted: formState.isSubmitted,
    disabled: field.disabled,
  });
  return { props: bound, fieldState, formState };
}

/** `FormsController`'s props: `useFormsController`'s, and what to draw. */
export type FormsControllerProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
> = UseFormsControllerProps<TFieldValues, TName, TTransformedValues> & {
  readonly render: (
    controller: UseFormsControllerReturn<TFieldValues, TName>,
  ) => ReactNode;
};

/**
 * `useFormsController` as a component, for fields drawn in a list, such
 * as a field array's lines, where a hook per field cannot be called.
 */
export function FormsController<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
>({
  render,
  ...props
}: FormsControllerProps<TFieldValues, TName, TTransformedValues>): ReactNode {
  return render(
    useFormsController<TFieldValues, TName, TTransformedValues>(props),
  );
}

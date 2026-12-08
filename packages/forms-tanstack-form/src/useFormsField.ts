import {
  useFieldBinding,
  useInputCheck,
  type BindingOptions,
  type BoundInputProps,
  type InputHandle,
} from "@gridkitjs/forms";
import {
  useField,
  useSelector,
  type AnyFormApi,
  type DeepKeys,
  type DeepValue,
  type FieldApi,
  type FieldAsyncValidateOrFn,
  type FieldValidateOrFn,
  type FormApi,
  type FormAsyncValidateOrFn,
  type FormValidateOrFn,
  type UseFieldOptionsBound,
} from "@tanstack/react-form";
import { useCallback, type ReactNode, type RefCallback } from "react";
import { registerHandle } from "./focusFirstInvalid";
import { withInputCheck } from "./inputValidator";
import { warningStoreOf } from "./useFormWarnings";

/** The values of a form `useForm` returned, typed by its default values. */
export type FormsFormValues<TForm extends AnyFormApi> =
  TForm["state"]["values"];

/** The names of a form's fields, dotted and bracketed: `lines[0].quantity`. */
export type FormsFieldName<TForm extends AnyFormApi> = DeepKeys<
  FormsFormValues<TForm>
>;

/** The value of the field `TName` of a form. */
export type FormsFieldValue<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> = DeepValue<FormsFormValues<TForm>, TName>;

type SyncValidator<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> =
  | undefined
  | FieldValidateOrFn<
      FormsFormValues<TForm>,
      TName,
      FormsFieldValue<TForm, TName>
    >;

type AsyncValidator<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> =
  | undefined
  | FieldAsyncValidateOrFn<
      FormsFormValues<TForm>,
      TName,
      FormsFieldValue<TForm, TName>
    >;

/**
 * The `FieldApi` of the field `TName`, as `useField` gives it, with the
 * form's own validator types and each field validator any function or
 * Standard Schema.
 */
export type FormsFieldApi<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> =
  TForm extends FormApi<
    FormsFormValues<TForm>,
    infer TOnMount extends undefined | FormValidateOrFn<FormsFormValues<TForm>>,
    infer TOnChange extends
      undefined | FormValidateOrFn<FormsFormValues<TForm>>,
    infer TOnChangeAsync extends
      undefined | FormAsyncValidateOrFn<FormsFormValues<TForm>>,
    infer TOnBlur extends undefined | FormValidateOrFn<FormsFormValues<TForm>>,
    infer TOnBlurAsync extends
      undefined | FormAsyncValidateOrFn<FormsFormValues<TForm>>,
    infer TOnSubmit extends
      undefined | FormValidateOrFn<FormsFormValues<TForm>>,
    infer TOnSubmitAsync extends
      undefined | FormAsyncValidateOrFn<FormsFormValues<TForm>>,
    infer TOnDynamic extends
      undefined | FormValidateOrFn<FormsFormValues<TForm>>,
    infer TOnDynamicAsync extends
      undefined | FormAsyncValidateOrFn<FormsFormValues<TForm>>,
    infer TOnServer extends
      undefined | FormAsyncValidateOrFn<FormsFormValues<TForm>>,
    infer TSubmitMeta
  >
    ? FieldApi<
        FormsFormValues<TForm>,
        TName,
        FormsFieldValue<TForm, TName>,
        SyncValidator<TForm, TName>,
        SyncValidator<TForm, TName>,
        AsyncValidator<TForm, TName>,
        SyncValidator<TForm, TName>,
        AsyncValidator<TForm, TName>,
        SyncValidator<TForm, TName>,
        AsyncValidator<TForm, TName>,
        SyncValidator<TForm, TName>,
        AsyncValidator<TForm, TName>,
        TOnMount,
        TOnChange,
        TOnChangeAsync,
        TOnBlur,
        TOnBlurAsync,
        TOnSubmit,
        TOnSubmitAsync,
        TOnDynamic,
        TOnDynamicAsync,
        TOnServer,
        TSubmitMeta
      >
    : never;

/**
 * The options `form.Field` takes, except `mode` (an array field binds its
 * lines, not the array), plus how the input binds. `validators.onChange`
 * runs after the input's own check.
 */
export type FormsFieldOptions<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> = Omit<
  UseFieldOptionsBound<
    FormsFormValues<TForm>,
    TName,
    FormsFieldValue<TForm, TName>,
    SyncValidator<TForm, TName>,
    SyncValidator<TForm, TName>,
    AsyncValidator<TForm, TName>,
    SyncValidator<TForm, TName>,
    AsyncValidator<TForm, TName>,
    SyncValidator<TForm, TName>,
    AsyncValidator<TForm, TName>,
    SyncValidator<TForm, TName>,
    AsyncValidator<TForm, TName>
  >,
  "name" | "mode"
> &
  BindingOptions<
    NonNullable<FormsFieldValue<TForm, TName>>,
    FormsFormValues<TForm>
  > & {
    /** The form `useForm` returned. */
    readonly form: TForm;
    readonly name: TName;
  };

/** What `useFormsField` gives: the input's props and the field. */
export interface FormsFieldReturn<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> {
  /** Spread onto any forms input whose value is the field's. */
  readonly props: BoundInputProps<NonNullable<FormsFieldValue<TForm, TName>>>;
  readonly field: FormsFieldApi<TForm, TName>;
}

/**
 * Binds one forms input to a field of a TanStack Form form, through
 * `useField`. The input's own error (text it cannot read, a code still
 * being checked, its own rules) runs first in the field's `onChange`
 * validator, so it refuses the submit. The library's errors show under
 * the forms `showMessages` setting, since TanStack Form leaves that to the
 * app; pass `focusFirstInvalid` as `useForm`'s `onSubmitInvalid` to focus
 * the first invalid field.
 */
export function useFormsField<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
>(options: FormsFieldOptions<TForm, TName>): FormsFieldReturn<TForm, TName> {
  type V = NonNullable<FormsFieldValue<TForm, TName>>;
  const {
    form,
    name,
    validators,
    updateOn,
    onChange,
    onCommit,
    onBlur,
    onValidate,
    message,
    handleRef,
    warn,
    warnOn,
    ...fieldOptions
  } = options;
  const check = useInputCheck();
  const field = useField({
    ...fieldOptions,
    form,
    name,
    validators: withInputCheck(validators, check),
  }) as FormsFieldApi<TForm, TName>;
  const submitted = useSelector(
    form.store,
    (state) => state.submissionAttempts > 0,
  );
  const { meta } = field.state;

  const bound = useFieldBinding<V, FormsFormValues<TForm>>({
    updateOn,
    onChange,
    onCommit,
    onBlur,
    onValidate,
    message,
    handleRef,
    warn,
    warnOn,
    warnings: warningStoreOf(form),
    values: () => form.store.state.values as FormsFormValues<TForm>,
    check,
    name,
    // Inside this function the form's type is still open, so TanStack's
    // types resolve the value to `any`; the caller sees it typed.
    value: field.state.value as V | undefined,
    setValue: (value) => {
      field.handleChange(value);
    },
    markBlurred: field.handleBlur,
    revalidate: () => {
      // Validates the value the form holds now, which a change handed over
      // in the same event already reached.
      void field.validate("change");
    },
    errors: meta.errors,
    errorTiming: "showMessages",
    touched: meta.isTouched,
    blurred: meta.isBlurred,
    dirty: meta.isDirty,
    submitted,
  });

  const boundRef = bound.handleRef;
  const registeredRef = useCallback<RefCallback<InputHandle<Readonly<V>>>>(
    (handle) => {
      if (handle === null) {
        return;
      }
      const unregister = registerHandle(form, name, handle);
      const release = boundRef(handle);
      return () => {
        unregister();
        if (typeof release === "function") {
          release();
        }
      };
    },
    [form, name, boundRef],
  );
  return { props: { ...bound, handleRef: registeredRef }, field };
}

/** `FormsField`'s props: `useFormsField`'s options, and what to draw. */
export type FormsFieldProps<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
> = FormsFieldOptions<TForm, TName> & {
  readonly children: (bound: FormsFieldReturn<TForm, TName>) => ReactNode;
};

/**
 * `useFormsField` as a component, as `form.Field` is `useField`'s, for
 * fields drawn in a list, such as an array field's lines, where a hook per
 * field cannot be called.
 */
export function FormsField<
  TForm extends AnyFormApi,
  TName extends FormsFieldName<TForm>,
>({ children, ...options }: FormsFieldProps<TForm, TName>): ReactNode {
  return children(useFormsField<TForm, TName>(options));
}

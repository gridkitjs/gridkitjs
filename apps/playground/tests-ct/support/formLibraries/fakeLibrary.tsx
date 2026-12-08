import {
  useFieldBinding,
  useInputCheck,
  warningStoreFor,
  type BindingOptions,
  type BoundInputProps,
  type WarningStore,
} from "@gridkitjs/forms";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** A rule of the fake library: an error for the value, or `undefined`. */
export type FakeRule = (value: unknown) => unknown;

interface FakeFieldState {
  readonly value: unknown;
  readonly touched: boolean;
  readonly blurred: boolean;
  readonly dirty: boolean;
  readonly errors: readonly unknown[];
}

interface FakeState {
  readonly fields: Readonly<Record<string, FakeFieldState>>;
  readonly submitted: boolean;
}

/**
 * A form library in a few lines, as the binding sees one: it holds every
 * value, touched, blurred and dirty flag and error, runs each field's
 * rules (the input check first) on `validate` and on submit, and refuses a
 * submit while any field holds an error.
 */
export interface FakeForm {
  readonly state: FakeState;
  readonly field: (name: string) => FakeFieldState;
  readonly setValue: (name: string, value: unknown) => void;
  /** A value set from elsewhere: the library's own `setValue`, which touches nothing. */
  readonly pushValue: (name: string, value: unknown) => void;
  readonly markBlurred: (name: string) => void;
  readonly validate: (name: string) => void;
  readonly setErrors: (name: string, errors: readonly unknown[]) => void;
  /** Validates every field; calls `onValid` with the values when none holds an error. */
  readonly submit: (onValid: (values: Record<string, unknown>) => void) => void;
  /** Back to the defaults, untouched, with no errors and no submit. */
  readonly reset: () => void;
  readonly register: (name: string, rules: readonly FakeRule[]) => void;
  /** Every field's value now. */
  readonly values: () => Record<string, unknown>;
  /** The form's warning store, as an adapter keys one by its form. */
  readonly warnings: WarningStore;
}

function fresh(value: unknown): FakeFieldState {
  return { value, touched: false, blurred: false, dirty: false, errors: [] };
}

function initial(defaults: Readonly<Record<string, unknown>>): FakeState {
  return {
    fields: Object.fromEntries(
      Object.entries(defaults).map(([name, value]) => [name, fresh(value)]),
    ),
    submitted: false,
  };
}

export function useFakeForm(
  defaults: Readonly<Record<string, unknown>>,
): FakeForm {
  const [state, setState] = useState(() => initial(defaults));
  // The latest state, for rules run in the same event as a change.
  const latest = useRef(state);
  const rules = useRef(new Map<string, readonly FakeRule[]>());
  // What a library keeps for the form's lifetime, to key its warnings by.
  const [formKey] = useState(() => ({}));

  const update = useCallback((next: (state: FakeState) => FakeState) => {
    latest.current = next(latest.current);
    setState(latest.current);
  }, []);
  const updateField = useCallback(
    (name: string, change: (field: FakeFieldState) => FakeFieldState) => {
      update((current) => ({
        ...current,
        fields: {
          ...current.fields,
          [name]: change(current.fields[name] ?? fresh(null)),
        },
      }));
    },
    [update],
  );
  const errorsOf = useCallback((name: string): unknown[] => {
    const value = latest.current.fields[name]?.value ?? null;
    return (rules.current.get(name) ?? [])
      .map((rule) => rule(value))
      .filter((error) => error !== undefined)
      .slice(0, 1);
  }, []);
  const values = useCallback(
    (): Record<string, unknown> =>
      Object.fromEntries(
        Object.entries(latest.current.fields).map(([name, field]) => [
          name,
          field.value,
        ]),
      ),
    [],
  );

  return {
    state,
    field: (name) => state.fields[name] ?? fresh(null),
    setValue: (name, value) => {
      updateField(name, (field) => ({
        ...field,
        value,
        touched: true,
        dirty: !Object.is(value, defaults[name] ?? null),
      }));
    },
    pushValue: (name, value) => {
      updateField(name, (field) => ({ ...field, value }));
    },
    markBlurred: (name) => {
      updateField(name, (field) => ({
        ...field,
        touched: true,
        blurred: true,
      }));
    },
    validate: (name) => {
      const errors = errorsOf(name);
      updateField(name, (field) => ({ ...field, errors }));
    },
    setErrors: (name, errors) => {
      updateField(name, (field) => ({ ...field, errors }));
    },
    submit: (onValid) => {
      const errors = new Map(
        Object.keys(latest.current.fields).map((name) => [
          name,
          errorsOf(name),
        ]),
      );
      update((current) => ({
        submitted: true,
        fields: Object.fromEntries(
          Object.entries(current.fields).map(([name, field]) => [
            name,
            { ...field, touched: true, errors: errors.get(name) ?? [] },
          ]),
        ),
      }));
      if ([...errors.values()].every((found) => found.length === 0)) {
        onValid(values());
      }
    },
    reset: () => {
      update(() => initial(defaults));
    },
    register: (name, fieldRules) => {
      rules.current.set(name, fieldRules);
    },
    values,
    warnings: warningStoreFor(formKey),
  };
}

/** How a field of the fake library binds, beside the app's `BindingOptions`. */
export interface FakeFieldOptions<V> extends BindingOptions<
  V,
  Record<string, unknown>
> {
  readonly rules?: readonly FakeRule[];
  readonly errorTiming?: "library" | "showMessages";
}

/**
 * Binds one forms input to a field of `form`, as an adapter does: the
 * input check is the field's first rule, so an error the input holds
 * blocks the fake submit, and its warning rules run in the form's store
 * with the form's values.
 */
export function useFakeField<V>(
  form: FakeForm,
  name: string,
  { rules = [], errorTiming = "library", ...binding }: FakeFieldOptions<V>,
): BoundInputProps<V> {
  const check = useInputCheck();
  useLayoutEffect(() => {
    form.register(name, [() => check.error() ?? undefined, ...rules]);
  });
  const field = form.field(name);
  return useFieldBinding<V, Record<string, unknown>>({
    ...binding,
    check,
    name,
    // The fake library holds whatever its fields were given.
    value: field.value as V | null,
    setValue: (value) => {
      form.setValue(name, value);
    },
    markBlurred: () => {
      form.markBlurred(name);
    },
    revalidate: () => {
      form.validate(name);
    },
    errors: field.errors,
    errorTiming,
    touched: field.touched,
    blurred: field.blurred,
    dirty: field.dirty,
    submitted: form.state.submitted,
    warnings: form.warnings,
    values: form.values,
  });
}

import type { InputCheck } from "@gridkitjs/forms";
import {
  isStandardSchemaValidator,
  type StandardSchemaV1,
} from "@tanstack/react-form";

/** What TanStack Form calls a field validator with, as far as this file reads it. */
export interface ValidatorProps {
  readonly value: unknown;
  readonly fieldApi: {
    parseValueWithSchema(schema: StandardSchemaV1): unknown;
  };
}

/** `validators` with the composed `onChange` that `withInputCheck` gives. */
export type CheckedValidators<TValidators extends object> = Omit<
  TValidators,
  "onChange"
> & {
  readonly onChange: (props: ValidatorProps) => unknown;
};

/** Runs the app's sync validator, a function or a Standard Schema. */
function runAppValidator(validator: unknown, props: ValidatorProps): unknown {
  if (typeof validator === "function") {
    return (validator as (props: ValidatorProps) => unknown)(props);
  }
  if (isStandardSchemaValidator(validator)) {
    return props.fieldApi.parseValueWithSchema(validator);
  }
  return undefined;
}

/**
 * `validators` with the input's own error (text it cannot read, a code
 * still being checked, its own rules) as the start of `onChange`: the
 * input's error when it holds one, else the app's `onChange`, a function
 * or a Standard Schema. A submit runs `onChange` too, so the input's error
 * refuses it. Every other validator, async ones included, is left as the
 * app gave it.
 */
export function withInputCheck<TValidators extends object>(
  validators: TValidators | undefined,
  check: InputCheck,
): CheckedValidators<TValidators> {
  const appOnChange: unknown =
    validators !== undefined && "onChange" in validators
      ? validators.onChange
      : undefined;
  const checked = {
    ...validators,
    onChange: (props: ValidatorProps) =>
      check.error() ?? runAppValidator(appOnChange, props),
  };
  // TypeScript cannot follow `TValidators`' other keys through the spread.
  return checked as CheckedValidators<TValidators>;
}

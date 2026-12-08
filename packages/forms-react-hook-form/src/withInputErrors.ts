import {
  get,
  set,
  type FieldError,
  type FieldErrors,
  type FieldValues,
  type Resolver,
  type ResolverOptions,
  type ResolverResult,
} from "react-hook-form";
import { INPUT_RULE, inputRuleCheck } from "./inputRule";

let wrapped: WeakSet<object> | undefined;

function wrappedResolvers(): WeakSet<object> {
  wrapped ??= new WeakSet();
  return wrapped;
}

/** Whether `resolver` came from `withInputErrors`. */
export function isInputErrorsResolver(resolver: unknown): boolean {
  return typeof resolver === "function" && wrappedResolvers().has(resolver);
}

/**
 * The error each bound input among `options.names` holds now, by name,
 * read through the field's `validate[INPUT_RULE]` entry.
 */
function inputErrors<TFieldValues extends FieldValues>(
  options: ResolverOptions<TFieldValues>,
): Map<string, string> {
  const errors = new Map<string, string>();
  for (const name of options.names ?? []) {
    const field: unknown = get(options.fields, name);
    const validate: unknown =
      typeof field === "object" && field !== null && "validate" in field
        ? field.validate
        : undefined;
    const check =
      typeof validate === "object" && validate !== null
        ? inputRuleCheck((validate as Record<string, unknown>)[INPUT_RULE])
        : null;
    const error = check?.error() ?? null;
    if (error !== null) {
      errors.set(name, error);
    }
  }
  return errors;
}

function withErrors<TFieldValues extends FieldValues, TTransformedValues>(
  result: ResolverResult<TFieldValues, TTransformedValues>,
  options: ResolverOptions<TFieldValues>,
): ResolverResult<TFieldValues, TTransformedValues> {
  const found = inputErrors(options);
  if (found.size === 0) {
    return result;
  }
  // A success's `errors` is empty, so this is the resolver's errors or none.
  const errors = { ...result.errors } as FieldErrors<TFieldValues>;
  for (const [name, message] of found) {
    const error: FieldError = { type: INPUT_RULE, message };
    set(errors, name, error);
  }
  return { values: {}, errors };
}

/**
 * A resolver that also reports each bound input's own error: text it
 * cannot read, a code still being checked, its own rules. react-hook-form
 * runs no field rules when a resolver is set, so wrap the app's resolver
 * with it, or that text would not block the submit. An input's error
 * replaces the resolver's for that field, with `type: "input"`.
 */
export function withInputErrors<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues,
>(
  resolver: Resolver<TFieldValues, TContext, TTransformedValues>,
): Resolver<TFieldValues, TContext, TTransformedValues> {
  const withInput: Resolver<TFieldValues, TContext, TTransformedValues> = (
    values,
    context,
    options,
  ) => {
    const result = resolver(values, context, options);
    return result instanceof Promise
      ? result.then((settled) => withErrors(settled, options))
      : withErrors(result, options);
  };
  wrappedResolvers().add(withInput);
  return withInput;
}

import type { Control, FieldValues } from "react-hook-form";
import { isInputErrorsResolver } from "./withInputErrors";

// Bundlers replace `process.env.NODE_ENV` with a string; without one, as in
// a browser loading the files unbundled, `process` does not exist.
declare const process: { readonly env: { readonly NODE_ENV?: string } };

function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

let warned: WeakSet<object> | undefined;

/**
 * Warns once per form, in a development build only, when the form has a
 * resolver that `withInputErrors` did not wrap: react-hook-form then runs
 * no field rules, so an input's own error would not block the submit.
 */
export function warnUnwrappedResolver<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues,
>(control: Control<TFieldValues, TContext, TTransformedValues>): void {
  const { resolver } = control._options;
  if (resolver === undefined || isInputErrorsResolver(resolver)) {
    return;
  }
  warned ??= new WeakSet();
  if (warned.has(control) || !isDevelopment()) {
    return;
  }
  warned.add(control);
  console.warn(
    "@gridkitjs/forms-react-hook-form: the form's resolver is not wrapped in withInputErrors(resolver), so text an input cannot read, or that breaks its own rules, will not block the submit.",
  );
}

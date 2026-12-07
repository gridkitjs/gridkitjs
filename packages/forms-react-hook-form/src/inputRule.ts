import type { InputCheck } from "@gridkitjs/forms";
import type {
  FieldPath,
  FieldValues,
  UseControllerProps,
  Validate,
} from "react-hook-form";

/**
 * The `rules.validate` key the input's own error is reported under, so a
 * react-hook-form error with `type: "input"` is one the input holds: text
 * it cannot read, a code still being checked, its own rules.
 */
export const INPUT_RULE = "input";

/** A field's `rules`, as `useController` takes them. */
export type ControllerRules<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = NonNullable<UseControllerProps<TFieldValues, TName>["rules"]>;

let checksByRule: WeakMap<object, InputCheck> | undefined;

function ruleChecks(): WeakMap<object, InputCheck> {
  checksByRule ??= new WeakMap();
  return checksByRule;
}

/**
 * The input check behind a field's `validate[INPUT_RULE]` entry, found
 * again from the entry alone, as a resolver reads it from its options.
 */
export function inputRuleCheck(rule: unknown): InputCheck | null {
  return typeof rule === "function" ? (ruleChecks().get(rule) ?? null) : null;
}

/**
 * `rules` with the input's own error as the first `validate` entry, under
 * `INPUT_RULE`, so react-hook-form runs it with the field's rules and
 * refuses a submit while the input holds an error. The app's `validate`
 * follows: a function under `"validate"`, a record with its keys; an app
 * rule already named `"input"` runs once the input check passes.
 */
export function withInputRule<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
>(
  rules: ControllerRules<TFieldValues, TName> | undefined,
  check: InputCheck,
): ControllerRules<TFieldValues, TName> {
  type Rule = Validate<unknown, TFieldValues>;
  const appValidate = rules?.validate as
    Rule | Record<string, Rule> | undefined;
  const appRules: Record<string, Rule> =
    appValidate === undefined
      ? {}
      : typeof appValidate === "function"
        ? { validate: appValidate }
        : appValidate;
  const { [INPUT_RULE]: appInputRule, ...otherRules } = appRules;
  const inputRule: Rule =
    appInputRule === undefined
      ? () => check.error() ?? true
      : (value, values) => check.error() ?? appInputRule(value, values);
  ruleChecks().set(inputRule, check);
  return { ...rules, validate: { [INPUT_RULE]: inputRule, ...otherRules } };
}

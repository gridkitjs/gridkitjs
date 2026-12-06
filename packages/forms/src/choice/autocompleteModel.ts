import {
  foldText,
  parsed,
  requiredRule,
  type AutocompleteDetails,
  type ChoiceOption,
  type FieldState,
  type Validator,
} from "@gridkitjs/forms-core";
import { validatorsOf } from "../useFieldInput";
import type { ChoiceKind } from "./useChoiceField";

/** The option a text names: its label, compared with case and accents folded. */
export function optionNamed<O extends ChoiceOption>(
  byLabel: ReadonlyMap<string, O>,
  text: string | null,
  locale: Intl.LocalesArgument,
): O | null {
  if (text === null) {
    return null;
  }
  return byLabel.get(foldText(text.trim(), locale).text) ?? null;
}

/**
 * An autocomplete's `ChoiceKind`: its value is its text, `null` when
 * empty. Text that names an option commits as that option's label, so
 * "paris" typed in full is "Paris".
 */
export function autocompleteKind<O extends ChoiceOption>(
  byLabel: ReadonlyMap<string, O>,
  locale: Intl.LocalesArgument,
  queryOf: (state: FieldState<string>) => string,
): ChoiceKind<string, AutocompleteDetails<O>> {
  return {
    defaultFormat: (value) => value ?? "",
    defaultParse: (text) =>
      parsed(
        text === ""
          ? null
          : (optionNamed(byLabel, text, locale)?.label ?? text),
      ),
    details: (current) => {
      const option = optionNamed(byLabel, current.value, locale);
      return {
        option: option?.label === current.value ? option : null,
        query: queryOf(current),
      };
    },
    submitted: (value) => [value ?? ""],
  };
}

/** What an autocomplete validates: text when required, and the app's rules. */
export function autocompleteValidators(
  needsValue: boolean,
  validate: Validator<string> | readonly Validator<string>[] | undefined,
): readonly Validator<string>[] {
  return [
    ...(needsValue ? [requiredRule<string>()] : []),
    ...validatorsOf(validate),
  ];
}

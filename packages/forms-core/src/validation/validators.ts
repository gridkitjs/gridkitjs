import {
  toFieldMessages,
  type FieldMessage,
  type FieldMessageInput,
} from "../messages/fieldMessage";
import type { FormsMessages } from "../messages/formsMessages";
import { countCharacters } from "../text";

/** What a validator knows beside the value. */
export interface ValidatorContext {
  /** The text the field shows. */
  readonly text: string;
  readonly locale: Intl.LocalesArgument;
  readonly messages: FormsMessages;
}

/** What a validator returns: one message or several, `null` or nothing when the value is fine. */
export type ValidationResult =
  FieldMessageInput | readonly FieldMessageInput[] | null | undefined;

/**
 * Checks a value. Called with every value, `null` included, after each
 * change, so it must be synchronous and cheap: anything slow or remote
 * belongs in `onBeforeCommit`. A string it returns is an error; a message
 * with another severity is shown and never blocks.
 */
export type Validator<V> = (
  value: V | null,
  context: ValidatorContext,
) => ValidationResult;

/** `null`, or a string of only whitespace, is `messages.required`. */
export function requiredRule<V>(): Validator<V> {
  return (value, { messages }) =>
    value === null || (typeof value === "string" && value.trim() === "")
      ? { text: messages.required, code: "required" }
      : null;
}

/**
 * `null` is `messages.requiredChoice`: a choice input with nothing
 * chosen. Its value holds keys, so an empty string is a key like any other.
 */
export function requiredChoiceRule<V>(): Validator<V> {
  return (value, { messages }) =>
    value === null ? { text: messages.requiredChoice, code: "required" } : null;
}

/**
 * More than `max` keys is `messages.tooManyChoices`: a choice input with
 * several values, given one over its limit. `null` passes.
 */
export function maxCountRule<K>(max: number): Validator<readonly K[]> {
  return (value, { messages }) =>
    value !== null && value.length > max
      ? { text: messages.tooManyChoices(max), code: "tooManyChoices" }
      : null;
}

/**
 * Fewer than `min` keys is `messages.tooFewChoices`. `null` passes, as an
 * empty text passes `minLengthRule`: `required` asks for a first choice.
 */
export function minCountRule<K>(min: number): Validator<readonly K[]> {
  return (value, { messages }) =>
    value !== null && value.length < min
      ? { text: messages.tooFewChoices(min), code: "tooFewChoices" }
      : null;
}

/** Fewer than `min` code points is `messages.tooShort`. `null` passes. */
export function minLengthRule(min: number): Validator<string> {
  return (value, { messages }) =>
    value !== null && countCharacters(value) < min
      ? { text: messages.tooShort(min), code: "tooShort" }
      : null;
}

/** More than `max` code points is `messages.tooLong`. `null` passes. */
export function maxLengthRule(max: number): Validator<string> {
  return (value, { messages }) =>
    value !== null && countCharacters(value) > max
      ? { text: messages.tooLong(max), code: "tooLong" }
      : null;
}

/**
 * The whole value must match `pattern`, as the HTML `pattern` attribute
 * reads it; `message` replaces `messages.patternMismatch`. `null` passes.
 */
export function patternRule(
  pattern: RegExp,
  message?: string,
): Validator<string> {
  // `g` and `y` make `test` remember where it stopped, so they are dropped.
  const whole = new RegExp(
    `^(?:${pattern.source})$`,
    pattern.flags.replace(/[gy]/g, ""),
  );
  return (value, { messages }) =>
    value !== null && !whole.test(value)
      ? { text: message ?? messages.patternMismatch, code: "pattern" }
      : null;
}

/** Something, an `@`, then a domain with a dot in it, and no spaces. */
const EMAIL_ADDRESS = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u;

/**
 * Text that is not one plain e-mail address (`name@example.com`) is
 * `messages.invalidEmail`. It checks the shape only: no display names
 * (`Ada <ada@example.com>`), groups or quoted parts. `null` passes.
 */
export function emailRule(): Validator<string> {
  return (value, { messages }) =>
    value !== null && !EMAIL_ADDRESS.test(value)
      ? { text: messages.invalidEmail, code: "email" }
      : null;
}

/**
 * Anything but `true` is the message `message` picks from the catalogue:
 * a required checkbox (`requiredChecked`) or switch (`requiredOn`).
 */
export function checkedRule(
  message: (messages: FormsMessages) => string,
): Validator<boolean> {
  return (value, context) =>
    value === true
      ? null
      : { text: message(context.messages), code: "required" };
}

/** Every message `validators` return for `value`, in their order. */
export function runValidators<V>(
  validators: readonly Validator<V>[],
  value: V | null,
  context: ValidatorContext,
): FieldMessage[] {
  return validators.flatMap((validator) =>
    toFieldMessages(validator(value, context), "validate"),
  );
}

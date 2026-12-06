import type { FieldMessage } from "../messages/fieldMessage";
import {
  runValidators,
  type Validator,
  type ValidatorContext,
} from "../validation/validators";

/** What a tag input adds to every event it fires. */
export interface TagDetails {
  /** Tags in the value now and not before, in the value's order. */
  readonly added: readonly string[];
  /** Tags in the value before and not now, in the previous value's order. */
  readonly removed: readonly string[];
  /** Tags of the value that the tag check refuses, still in it. */
  readonly invalid: readonly string[];
  /** The text left in the box, not yet a tag. */
  readonly pending: string;
}

/** Line breaks always separate tags in pasted text. */
const LINE_BREAK = /\r\n|\r|\n/u;

/**
 * `text` cut at every one of `separators` and at line breaks, in order,
 * each piece as written (`parseTag` trims it): `"a@x.com, b@y.com"` with
 * `[","]` is `["a@x.com", " b@y.com"]`. Text holding no separator is one
 * piece.
 */
export function splitTags(
  text: string,
  separators: readonly string[],
): string[] {
  let pieces = text.split(LINE_BREAK);
  for (const separator of separators) {
    if (separator !== "") {
      pieces = pieces.flatMap((piece) => piece.split(separator));
    }
  }
  return pieces;
}

/** Whether `text` holds a separator or a line break: a paste of several tags. */
export function hasTagSeparator(
  text: string,
  separators: readonly string[],
): boolean {
  return splitTags(text, separators).length > 1;
}

/** The tags of `from` not matched one for one in `to`, in `from`'s order. */
function missingTags(from: readonly string[], to: readonly string[]): string[] {
  const left = new Map<string, number>();
  for (const tag of to) {
    left.set(tag, (left.get(tag) ?? 0) + 1);
  }
  return from.filter((tag) => {
    const count = left.get(tag) ?? 0;
    if (count === 0) {
      return true;
    }
    left.set(tag, count - 1);
    return false;
  });
}

/**
 * A tag input's details. A tag held twice counts twice, so adding a
 * second copy of one is an `added` of that tag.
 */
export function tagDetails(
  value: readonly string[] | null,
  previous: readonly string[] | null,
  isInvalid: (tag: string) => boolean,
  pending: string,
): TagDetails {
  const now = value ?? [];
  const before = previous ?? [];
  return {
    added: missingTags(now, before),
    removed: missingTags(before, now),
    invalid: now.filter(isInvalid),
    pending,
  };
}

/** Every message `validators` return for one tag, checked as text of its own. */
export function tagMessages(
  tag: string,
  validators: readonly Validator<string>[],
  context: Omit<ValidatorContext, "text">,
): FieldMessage[] {
  return runValidators(validators, tag, { ...context, text: tag });
}

/** Whether `validators` refuse `tag`: one of them returns an error. */
export function isInvalidTag(
  tag: string,
  validators: readonly Validator<string>[],
  context: Omit<ValidatorContext, "text">,
): boolean {
  return tagMessages(tag, validators, context).some(
    (message) => message.severity === "error",
  );
}

const tagLists = new Map<string, Intl.ListFormat>();

function tagList(locale: Intl.LocalesArgument): Intl.ListFormat {
  const key = locale === undefined ? "" : String(locale);
  let format = tagLists.get(key);
  if (format === undefined) {
    format = new Intl.ListFormat(locale, { type: "unit", style: "short" });
    tagLists.set(key, format);
  }
  return format;
}

/**
 * Tags `validators` refuse, each checked as text of its own, make the
 * whole value `messages.invalidTags` (code `"invalidTags"`), which names
 * them: "1 entry is not valid: x@". A warning a validator returns for a tag
 * refuses nothing. `null` passes.
 */
export function tagsRule(
  validators: readonly Validator<string>[],
): Validator<readonly string[]> {
  return (value, { locale, messages }) => {
    const invalid = (value ?? []).filter((tag) =>
      isInvalidTag(tag, validators, { locale, messages }),
    );
    return invalid.length === 0
      ? null
      : {
          text: messages.invalidTags(
            invalid.length,
            tagList(locale).format(invalid),
          ),
          code: "invalidTags",
        };
  };
}

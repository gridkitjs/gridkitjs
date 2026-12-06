import {
  maxCountRule,
  parsed,
  requiredChoiceRule,
  tagDetails,
  tagsRule,
  type TagDetails,
  type Validator,
} from "@gridkitjs/forms-core";
import { validatorsOf } from "../useFieldInput";
import { listFormat } from "./selectModel";
import type { ChoiceKind } from "./useChoiceField";

/** What a tag input does with a tag `validateTag` refuses. */
export type InvalidTags = "mark" | "refuse";

/** The default `parseTag`: the text trimmed, `null` when nothing is left. */
export function trimTag(text: string): string | null {
  const tag = text.trim();
  return tag === "" ? null : tag;
}

/** A list of tags as a value: `null` when it holds none. */
export function tagsValue(tags: readonly string[]): readonly string[] | null {
  return tags.length === 0 ? null : tags;
}

function sameTags(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

/**
 * A tag input's `ChoiceKind`: its tags joined as a list for its text, the
 * box's text never read as a value (only adding a tag changes it), its
 * details and one submitted value per tag.
 */
export function tagKind(
  locale: Intl.LocalesArgument,
  isInvalid: (tag: string) => boolean,
  pending: () => string,
): ChoiceKind<readonly string[], TagDetails> {
  return {
    defaultFormat: (value) => listFormat(locale).format(value ?? []),
    defaultParse: (_text, current) => parsed(current),
    details: (current, previous) =>
      tagDetails(current.value, previous.value, isInvalid, pending()),
    submitted: (value) => value ?? [],
    equals: sameTags,
  };
}

/**
 * What a tag input validates: a tag when required, the count, every tag
 * against `validateTag` when invalid tags are kept marked, and the app's
 * rules over the list.
 */
export function tagValidators({
  needsValue,
  maxCount,
  tagChecks,
  invalidTags,
  validate,
}: {
  readonly needsValue: boolean;
  readonly maxCount: number | undefined;
  readonly tagChecks: readonly Validator<string>[];
  readonly invalidTags: InvalidTags;
  readonly validate:
    | Validator<readonly string[]>
    | readonly Validator<readonly string[]>[]
    | undefined;
}): readonly Validator<readonly string[]>[] {
  return [
    ...(needsValue ? [requiredChoiceRule<readonly string[]>()] : []),
    ...(maxCount === undefined ? [] : [maxCountRule<string>(maxCount)]),
    ...(invalidTags === "mark" && tagChecks.length > 0
      ? [tagsRule(tagChecks)]
      : []),
    ...validatorsOf(validate),
  ];
}

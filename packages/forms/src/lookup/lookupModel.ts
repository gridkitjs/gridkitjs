import {
  parsed,
  singleChoiceDetails,
  unreadable,
  type CodeAnswer,
  type CodeMatchKind,
  type FormsMessages,
  type LookupOption,
  type OptionKey,
  type ParseResult,
} from "@gridkitjs/forms-core";
import type { OptionColumn } from "../choice/OptionList";
import type { LookupDescription, SingleLookupDetails } from "./lookupBaseProps";

/** What a local list matches typed text against, by default. */
export const LOOKUP_MATCH_FIELDS: readonly string[] = [
  "label",
  "description",
  "keywords",
];

/** The suggestions' columns when the app gives none: the code and the description. */
export function lookupColumns(strings: FormsMessages): readonly OptionColumn[] {
  return [
    { id: "label", header: strings.lookupCode, width: "auto" },
    { id: "description", header: strings.lookupDescription },
  ];
}

/** The text a description field shows for `option`. */
export function descriptionText<K extends OptionKey, R>(
  option: LookupOption<K, R>,
  description: LookupDescription<K, R>,
): string {
  if (description.text !== undefined) {
    return description.text(option);
  }
  return description.id === "description"
    ? (option.description ?? "")
    : (option.columns?.[description.id] ?? "");
}

/**
 * How a typed code reads once it is answered: the record's key on an
 * exact match, else why it names no record.
 */
export function lookupReading<K extends OptionKey, R>(
  answer: CodeAnswer<LookupOption<K, R>>,
  strings: FormsMessages,
): ParseResult<K> {
  if (answer.kind === "failed") {
    return unreadable(strings.lookupFailed);
  }
  const code = answer.code.trim();
  switch (answer.match.kind) {
    case "exact":
      return parsed(answer.match.option.value);
    case "several":
      return unreadable(strings.lookupSeveral(code));
    case "partial":
    case "none":
      return unreadable(strings.lookupNoMatch(code));
  }
}

/** The records of `options`: the `data` of each that has one. */
function recordsOf<K extends OptionKey, R>(
  options: readonly LookupOption<K, R>[],
): R[] {
  const records: R[] = [];
  for (const option of options) {
    if (option.data !== undefined) {
      records.push(option.data);
    }
  }
  return records;
}

/** The details of a change between two values of a lookup with one value. */
export function singleLookupDetails<K extends OptionKey, R>(
  value: K | null,
  previous: K | null,
  optionOf: (key: K) => LookupOption<K, R> | null,
  query: string,
  match: CodeMatchKind | null,
): SingleLookupDetails<K, R> {
  const details = singleChoiceDetails(value, previous, optionOf, query);
  const known = (key: K | null): LookupOption<K, R> | null =>
    key === null ? null : optionOf(key);
  return {
    ...details,
    records: recordsOf(details.options),
    match,
    record: known(value)?.data ?? null,
    previousRecord: known(previous)?.data ?? null,
  };
}

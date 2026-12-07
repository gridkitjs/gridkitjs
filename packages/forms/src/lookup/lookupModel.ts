import {
  choiceDetails,
  hasKey,
  parsed,
  sameKeys,
  singleChoiceDetails,
  toKeyList,
  unreadable,
  valueKeys,
  type CodeAnswer,
  type CodeMatchKind,
  type CodeResolver,
  type FieldState,
  type FormsMessages,
  type KeyList,
  type LookupOption,
  type OptionKey,
  type ParseResult,
  type Validator,
} from "@gridkitjs/forms-core";
import type { OptionColumn } from "../choice/OptionList";
import type {
  LookupDescription,
  LookupDetails,
  SingleLookupDetails,
} from "./lookupBaseProps";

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
 * Why an answered code names no record, or `null` when one record has
 * it: the error a lookup shows for the code.
 */
export function codeProblem<O>(
  answer: CodeAnswer<O>,
  strings: FormsMessages,
): string | null {
  if (answer.kind === "failed") {
    return strings.lookupFailed;
  }
  const code = answer.code.trim();
  switch (answer.match.kind) {
    case "exact":
      return null;
    case "several":
      return strings.lookupSeveral(code);
    case "partial":
    case "none":
      return strings.lookupNoMatch(code);
  }
}

/**
 * How a typed code reads once it is answered: the value holding the
 * record's key on an exact match, else why it names no record.
 */
export function lookupReading<K extends OptionKey, R, V>(
  answer: CodeAnswer<LookupOption<K, R>>,
  strings: FormsMessages,
  valueOf: (key: K) => V | null,
): ParseResult<V> {
  if (answer.kind === "resolved" && answer.match.kind === "exact") {
    return parsed(valueOf(answer.match.option.value));
  }
  return unreadable(codeProblem(answer, strings) ?? strings.lookupFailed);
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

/** The details of a change between two values of a lookup with several values. */
export function multipleLookupDetails<K extends OptionKey, R>(
  value: KeyList<K>,
  previous: KeyList<K>,
  optionOf: (key: K) => LookupOption<K, R> | null,
  query: string,
  match: CodeMatchKind | null,
): LookupDetails<K, R> {
  const details = choiceDetails(value, previous, optionOf, query);
  return { ...details, records: recordsOf(details.options), match };
}

/** How a lookup's value holds its keys: one, or several. */
export interface LookupShape<K extends OptionKey, R, V, D extends object> {
  readonly multiple: boolean;
  readonly keys: (value: V | null) => readonly K[];
  readonly fromKeys: (keys: readonly K[]) => V | null;
  readonly details: (
    value: V | null,
    previous: V | null,
    optionOf: (key: K) => LookupOption<K, R> | null,
    query: string,
    match: CodeMatchKind | null,
  ) => D;
  readonly equals?: ((a: V, b: V) => boolean) | undefined;
}

export function singleLookupShape<K extends OptionKey, R>(): LookupShape<
  K,
  R,
  K,
  SingleLookupDetails<K, R>
> {
  return {
    multiple: false,
    keys: (value) => (value === null ? [] : [value]),
    fromKeys: (keys) => keys.at(-1) ?? null,
    details: singleLookupDetails,
  };
}

export function multipleLookupShape<K extends OptionKey, R>(): LookupShape<
  K,
  R,
  readonly K[],
  LookupDetails<K, R>
> {
  return {
    multiple: true,
    keys: valueKeys,
    fromKeys: toKeyList,
    details: multipleLookupDetails,
    equals: sameKeys,
  };
}

/** Whether `state` is still reading `text` with the resolver: a commit waits on it. */
export function waitsOn<V>(state: FieldState<V>, text: string): boolean {
  const { draft } = state;
  return (
    draft.kind === "text" &&
    draft.reading.kind === "resolving" &&
    draft.text === text
  );
}

/** Whether the resolver's answer is about `state`'s text: typed text being or already read. */
export function answersDraft<V>(state: FieldState<V>): boolean {
  const { draft } = state;
  return (
    draft.kind === "text" &&
    (draft.reading.kind === "resolving" || draft.reading.kind === "unreadable")
  );
}

/** A code read, and how it matched: `key` is the exact match's. */
export interface LastRead<K> {
  readonly text: string;
  readonly match: CodeMatchKind | null;
  readonly key: K | null;
}

export function readOf<K extends OptionKey, R>(
  text: string,
  answer: CodeAnswer<LookupOption<K, R>>,
): LastRead<K> {
  if (answer.kind === "failed") {
    return { text, match: null, key: null };
  }
  const { match } = answer;
  return {
    text,
    match: match.kind,
    key: match.kind === "exact" ? match.option.value : null,
  };
}

/**
 * The error of a typed query the resolver answered with no single
 * record, while the query is still the text it answered: several
 * values keep such a query out of the value and flag it.
 */
export function queryRule<K extends OptionKey, R, F, V>(
  resolver: CodeResolver<LookupOption<K, R>, F, AbortSignal>,
  query: () => string,
): Validator<V> {
  return (_value, { messages }) => {
    const answer = resolver.getState();
    const text = query();
    return text !== "" &&
      (answer.kind === "resolved" || answer.kind === "failed") &&
      answer.code === text
      ? codeProblem(answer, messages)
      : null;
  };
}

/**
 * A lookup's suggestions with its recent records first, under `header`,
 * and not again among the rest; with several values, the recent records
 * already chosen are left out.
 */
export function withRecent<K extends OptionKey, R>(
  listed: readonly LookupOption<K, R>[],
  recent: readonly LookupOption<K, never>[],
  header: string,
  leftOut: readonly K[],
): readonly LookupOption<K, R>[] {
  const shown = recent.filter((option) => !hasKey(leftOut, option.value));
  if (shown.length === 0) {
    return listed;
  }
  const shownKeys = shown.map((option) => option.value);
  return [
    ...shown.map((option) => ({ ...option, group: header })),
    ...listed.filter((option) => !hasKey(shownKeys, option.value)),
  ];
}

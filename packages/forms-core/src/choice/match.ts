import { localeKey } from "../localeKey";
import type { ChoiceOption } from "./options";

/**
 * How a query matches: anywhere in a field, at its start, or every query
 * word at the start of a word of some field, in any order.
 */
export type MatchMode = "contains" | "startsWith" | "words";

/** `[start, end)` in UTF-16 units of the original text, always whole graphemes. */
export type TextRange = readonly [start: number, end: number];

/**
 * Where an option matched: ranges by field id (`"label"`, `"description"`,
 * `"keywords"`, a column id). A field that matched with nothing to
 * highlight, such as `"keywords"`, holds no ranges.
 */
export interface OptionMatch {
  readonly fields: Readonly<Record<string, readonly TextRange[]>>;
}

/**
 * Text folded for matching, with the original range each folded UTF-16
 * unit came from: `starts[i]` and `ends[i]` bound the grapheme of unit `i`.
 */
export interface FoldedText {
  readonly text: string;
  readonly starts: readonly number[];
  readonly ends: readonly number[];
}

/** What a matcher is told besides the option and the query. */
export interface MatchContext<O> {
  readonly mode: MatchMode;
  readonly locale: Intl.LocalesArgument;
  /** Field ids to search. */
  readonly fields: readonly string[];
  /** The built-in matcher, to fall back on or wrap. */
  readonly defaultMatch: (option: O, query: string) => OptionMatch | null;
}

/**
 * An app's matcher. `true` is a match with nothing highlighted; `false` or
 * `null` is no match.
 */
export type OptionMatcher<O> = (
  option: O,
  query: string,
  context: MatchContext<O>,
) => OptionMatch | boolean | null;

/** The fields matched when an input names none. */
export const DEFAULT_MATCH_FIELDS: readonly string[] = ["label", "keywords"];

const MARKS = /\p{Mn}/gu;
// Scripts whose nonspacing marks are accents or optional vowel points;
// elsewhere (Devanagari, Thai, the Japanese voiced mark) a mark is part of
// the letter and stays.
const FOLDED_MARK_BASE =
  /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Arabic}]/u;
const WHITESPACE = /\s+/u;

const segmenters = new Map<string, Intl.Segmenter>();

function segmenter(
  locale: Intl.LocalesArgument,
  granularity: "grapheme" | "word",
): Intl.Segmenter {
  const key = `${granularity}|${localeKey(locale)}`;
  let found = segmenters.get(key);
  if (found === undefined) {
    found = new Intl.Segmenter(locale, { granularity });
    segmenters.set(key, found);
  }
  return found;
}

const dotlessILocales = new Map<string, boolean>();

/** Whether the locale lowers "I" to dotless "ı", so "ı" must not fold to "i". */
function keepsDotlessI(locale: Intl.LocalesArgument): boolean {
  const key = localeKey(locale);
  let keeps = dotlessILocales.get(key);
  if (keeps === undefined) {
    const language = segmenter(locale, "grapheme")
      .resolvedOptions()
      .locale.split("-")[0];
    keeps = language === "tr" || language === "az";
    dotlessILocales.set(key, keeps);
  }
  return keeps;
}

// Printable ASCII folds to its lower case one unit for one, which spares
// most labels the per-grapheme work.
const PLAIN_ASCII = /^[\x20-\x7e]*$/;

// Below U+0300 (where combining marks start) every unit but CR and LF is a
// grapheme of its own, so Latin-1 and Latin Extended text needs no segmenter.
const SINGLE_UNIT_GRAPHEMES = /^[\x20-\x7e\xa0-\u02ff]*$/;

function graphemes(
  text: string,
  locale: Intl.LocalesArgument,
): Iterable<{ readonly segment: string; readonly index: number }> {
  return SINGLE_UNIT_GRAPHEMES.test(text)
    ? Array.from(text, (segment, index) => ({ segment, index }))
    : segmenter(locale, "grapheme").segment(text);
}

function lowerAscii(text: string, dotlessI: boolean): string {
  return (dotlessI ? text.replaceAll("I", "ı") : text).toLowerCase();
}

function foldGrapheme(
  grapheme: string,
  locale: Intl.LocalesArgument,
  dotlessI: boolean,
): string {
  if (PLAIN_ASCII.test(grapheme)) {
    return lowerAscii(grapheme, dotlessI);
  }
  // Lowered before decomposing, so the Turkish "İ" lowers to "i".
  let folded = grapheme
    .normalize("NFC")
    .toLocaleLowerCase(locale)
    .normalize("NFKD");
  if (FOLDED_MARK_BASE.test(folded)) {
    folded = folded.replace(MARKS, "");
  }
  if (!dotlessI) {
    folded = folded.replaceAll("ı", "i");
  }
  return folded.replaceAll("ς", "σ");
}

/**
 * `text` folded for matching, one grapheme at a time: lower case in the
 * locale, compatibility forms decomposed (full width, ligatures), accents
 * dropped from Latin, Greek, Cyrillic, Hebrew and Arabic letters, dotless
 * "ı" as "i" outside Turkish and Azerbaijani, and a final sigma as "σ".
 * Nothing expands: "ß" stays "ß".
 */
export function foldText(
  text: string,
  locale: Intl.LocalesArgument,
): FoldedText {
  const folded = fold(text, locale);
  if (folded.starts !== null) {
    return folded;
  }
  const starts = Array.from({ length: text.length }, (_, unit) => unit);
  return {
    text: folded.text,
    starts,
    ends: starts.map((unit) => unit + 1),
  };
}

/** `FoldedText` whose `starts` and `ends` are `null` when every unit maps to itself. */
type Folding =
  | FoldedText
  | { readonly text: string; readonly starts: null; readonly ends: null };

function fold(text: string, locale: Intl.LocalesArgument): Folding {
  const dotlessI = keepsDotlessI(locale);
  if (PLAIN_ASCII.test(text)) {
    return { text: lowerAscii(text, dotlessI), starts: null, ends: null };
  }
  let folded = "";
  const starts: number[] = [];
  const ends: number[] = [];
  for (const { segment, index } of graphemes(text, locale)) {
    const part = foldGrapheme(segment, locale, dotlessI);
    folded += part;
    const end = index + segment.length;
    for (let unit = 0; unit < part.length; unit++) {
      starts.push(index);
      ends.push(end);
    }
  }
  return { text: folded, starts, ends };
}

/** A field's folded text, with where its words start once asked. */
interface FoldedField {
  readonly original: string;
  readonly folded: Folding;
  wordStarts: readonly number[] | null;
}

function foldField(text: string, locale: Intl.LocalesArgument): FoldedField {
  return { original: text, folded: fold(text, locale), wordStarts: null };
}

/** Where folded unit `unit` comes from in the original text. */
function startOf(folded: Folding, unit: number): number {
  return folded.starts === null ? unit : (folded.starts[unit] ?? 0);
}

function endOf(folded: Folding, unit: number): number {
  return folded.ends === null ? unit + 1 : (folded.ends[unit] ?? 0);
}

/** Where each word of the original text starts in the folded text. */
function wordStartsOf(
  field: FoldedField,
  locale: Intl.LocalesArgument,
): readonly number[] {
  if (field.wordStarts !== null) {
    return field.wordStarts;
  }
  const { folded } = field;
  const length = folded.text.length;
  const found: number[] = [];
  let unit = 0;
  for (const { index, isWordLike } of segmenter(locale, "word").segment(
    field.original,
  )) {
    while (unit < length && startOf(folded, unit) < index) {
      unit += 1;
    }
    if (isWordLike === true && unit < length) {
      found.push(unit);
    }
  }
  field.wordStarts = found;
  return found;
}

function originalRange(
  folded: Folding,
  start: number,
  length: number,
): TextRange {
  return [startOf(folded, start), endOf(folded, start + length - 1)];
}

/** Where `query` (folded, one word in `words` mode) first matches in `field`; `null` for nowhere. */
function findIn(
  field: FoldedField,
  query: string,
  mode: MatchMode,
  locale: Intl.LocalesArgument,
): TextRange | null {
  const { folded } = field;
  let start: number;
  switch (mode) {
    case "contains":
      start = folded.text.indexOf(query);
      break;
    case "startsWith":
      start = folded.text.startsWith(query) ? 0 : -1;
      break;
    case "words":
      start =
        wordStartsOf(field, locale).find((at) =>
          folded.text.startsWith(query, at),
        ) ?? -1;
      break;
  }
  return start === -1 ? null : originalRange(folded, start, query.length);
}

/** Sorted, with overlapping and touching ranges joined. */
function joinRanges(ranges: readonly TextRange[]): readonly TextRange[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const joined: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = joined.at(-1);
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      joined.push([start, end]);
    }
  }
  return joined;
}

/** The query folded and split as `mode` searches for it; `[]` for an empty query. */
function queryParts(
  query: string,
  mode: MatchMode,
  locale: Intl.LocalesArgument,
): readonly string[] {
  const folded = foldText(query.trim(), locale).text;
  if (folded === "") {
    return [];
  }
  return mode === "words"
    ? folded.split(WHITESPACE).filter((word) => word !== "")
    : [folded];
}

/** Ranges of every part in `field`, or `null` when one part is missing. */
function matchParts(
  field: FoldedField,
  parts: readonly string[],
  mode: MatchMode,
  locale: Intl.LocalesArgument,
): readonly TextRange[] | null {
  const ranges: TextRange[] = [];
  for (const part of parts) {
    const range = findIn(field, part, mode, locale);
    if (range === null) {
      return null;
    }
    ranges.push(range);
  }
  return joinRanges(ranges);
}

/**
 * The ranges of `query` in `text`, on the original text: `[]` for an empty
 * query (it matches everything), `null` for no match. In `words` mode every
 * query word must start a word of `text`.
 */
export function matchText(
  text: string,
  query: string,
  mode: MatchMode,
  locale: Intl.LocalesArgument,
): readonly TextRange[] | null {
  const parts = queryParts(query, mode, locale);
  if (parts.length === 0) {
    return [];
  }
  return matchParts(foldField(text, locale), parts, mode, locale);
}

/** The texts of one field of an option: `[]` when it has none. */
function fieldTexts(option: ChoiceOption, field: string): readonly string[] {
  switch (field) {
    case "label":
      return [option.label];
    case "description":
      return option.description === undefined ? [] : [option.description];
    case "keywords":
      return option.keywords ?? [];
    default: {
      const text = option.columns?.[field];
      return text === undefined ? [] : [text];
    }
  }
}

/** One option's fields, folded. */
type FoldedOption = readonly {
  readonly field: string;
  readonly texts: readonly FoldedField[];
}[];

function foldOption(
  option: ChoiceOption,
  fields: readonly string[],
  locale: Intl.LocalesArgument,
): FoldedOption {
  return fields.map((field) => ({
    field,
    texts: fieldTexts(option, field).map((text) => foldField(text, locale)),
  }));
}

// Keywords are never shown, so a keyword match holds no ranges; every other
// field holds the ranges of its one text.
function rangesFor(
  field: string,
  ranges: readonly TextRange[],
): readonly TextRange[] {
  return field === "keywords" ? [] : ranges;
}

function matchFolded(
  option: FoldedOption,
  parts: readonly string[],
  mode: MatchMode,
  locale: Intl.LocalesArgument,
): OptionMatch | null {
  if (parts.length === 0) {
    return { fields: {} };
  }
  if (mode !== "words") {
    const fields: Record<string, readonly TextRange[]> = {};
    for (const { field, texts } of option) {
      for (const text of texts) {
        const ranges = matchParts(text, parts, mode, locale);
        if (ranges !== null) {
          fields[field] = rangesFor(field, ranges);
          break;
        }
      }
    }
    return Object.keys(fields).length === 0 ? null : { fields };
  }
  // Each query word may match a different field.
  const found = new Map<string, TextRange[]>();
  for (const part of parts) {
    let matched = false;
    for (const { field, texts } of option) {
      for (const text of texts) {
        const range = findIn(text, part, mode, locale);
        if (range !== null) {
          const ranges = found.get(field) ?? [];
          ranges.push(range);
          found.set(field, ranges);
          matched = true;
        }
      }
    }
    if (!matched) {
      return null;
    }
  }
  const fields: Record<string, readonly TextRange[]> = {};
  for (const [field, ranges] of found) {
    fields[field] = rangesFor(field, joinRanges(ranges));
  }
  return { fields };
}

/**
 * Where `query` matches `option` in the context's fields, or `null`. An
 * empty query matches with nothing highlighted.
 */
export function matchOption<O extends ChoiceOption>(
  option: O,
  query: string,
  context: Omit<MatchContext<O>, "defaultMatch">,
): OptionMatch | null {
  const { mode, locale, fields } = context;
  return matchFolded(
    foldOption(option, fields, locale),
    queryParts(query, mode, locale),
    mode,
    locale,
  );
}

/** An option a search kept, with its place in the list and where it matched. */
export interface OptionHit<O> {
  readonly option: O;
  readonly index: number;
  readonly match: OptionMatch;
}

/**
 * A list's options folded once for one set of fields and one locale, so
 * a keystroke folds only the query.
 */
export interface OptionIndex<O extends ChoiceOption> {
  readonly options: readonly O[];
  /** Where `query` matches the option at `index`, or `null`. */
  readonly matchAt: (
    index: number,
    query: string,
    mode: MatchMode,
  ) => OptionMatch | null;
  /**
   * Every option `query` matches, in list order. An app's `matcher`
   * decides in place of the built-in one, which it receives as
   * `defaultMatch`.
   */
  readonly search: (
    query: string,
    mode: MatchMode,
    matcher?: OptionMatcher<O>,
  ) => readonly OptionHit<O>[];
}

/** `options` folded once, for matching on `fields` in `locale`. */
export function createOptionIndex<O extends ChoiceOption>(
  options: readonly O[],
  fields: readonly string[],
  locale: Intl.LocalesArgument,
): OptionIndex<O> {
  const folded = new Map<number, FoldedOption>();
  const indexOf = new Map<O, number>();
  options.forEach((option, index) => {
    if (!indexOf.has(option)) {
      indexOf.set(option, index);
    }
  });

  const foldedAt = (index: number, option: O): FoldedOption => {
    let found = folded.get(index);
    if (found === undefined) {
      found = foldOption(option, fields, locale);
      folded.set(index, found);
    }
    return found;
  };

  const matchAt = (
    index: number,
    query: string,
    mode: MatchMode,
  ): OptionMatch | null => {
    const option = options[index];
    return option === undefined
      ? null
      : matchFolded(
          foldedAt(index, option),
          queryParts(query, mode, locale),
          mode,
          locale,
        );
  };

  const search = (
    query: string,
    mode: MatchMode,
    matcher?: OptionMatcher<O>,
  ): readonly OptionHit<O>[] => {
    const parts = queryParts(query, mode, locale);
    const defaultMatch = (option: O, asked: string): OptionMatch | null => {
      const index = indexOf.get(option);
      if (index === undefined) {
        return matchOption(option, asked, { mode, locale, fields });
      }
      return asked === query
        ? matchFolded(foldedAt(index, option), parts, mode, locale)
        : matchAt(index, asked, mode);
    };
    const context: MatchContext<O> = { mode, locale, fields, defaultMatch };
    const hits: OptionHit<O>[] = [];
    options.forEach((option, index) => {
      const match =
        matcher === undefined
          ? matchFolded(foldedAt(index, option), parts, mode, locale)
          : matcherResult(matcher(option, query, context));
      if (match !== null) {
        hits.push({ option, index, match });
      }
    });
    return hits;
  };

  return { options, matchAt, search };
}

function matcherResult(
  result: OptionMatch | boolean | null,
): OptionMatch | null {
  if (result === true) {
    return { fields: {} };
  }
  return result === false ? null : result;
}

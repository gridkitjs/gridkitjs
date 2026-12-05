import type { FieldState } from "../field/state";
import { localeKey } from "../localeKey";
import {
  parsed,
  unreadable,
  type FormatContext,
  type ParseContext,
  type ParseResult,
} from "../parse";
import type { Validator } from "../validation/validators";
import { cleanDateText, foldWord } from "./text";

/** The unit a duration's value is held in. */
export type DurationUnit = "millisecond" | "second" | "minute" | "hour";

/** How a duration is written: `"units"` ("1h 30m"), `"clock"` ("1:30") or `"decimal"` hours ("1.5"). */
export type DurationNotation = "units" | "clock" | "decimal";

/** How a duration field reads and writes. */
export interface DurationOptions {
  /** The field's locale unless given. */
  readonly locale?: Intl.LocalesArgument;
  /** The unit the value is held in; `"minute"` by default, so timesheet values stay whole. */
  readonly valueUnit?: DurationUnit | undefined;
  /** What a bare number means: `"hour"` by default, so "1.5" is an hour and a half. */
  readonly inputUnit?: "minute" | "hour" | undefined;
  /** The smallest part that can be typed; finer parts round half up to it. `"minute"` by default. */
  readonly precision?: "minute" | "second" | undefined;
  /** How the value is written; `"units"` by default. */
  readonly notation?: DurationNotation | undefined;
  /** How many hours a day (`d`) is: 24 by default, 8 for a working day. */
  readonly hoursPerDay?: number | undefined;
  /** Whether a duration may be negative. */
  readonly allowNegative?: boolean | undefined;
}

/** What a duration text reads as: nothing, a value in the value unit, or why it cannot be read. */
export type DurationReading =
  | { readonly kind: "empty" }
  | { readonly kind: "duration"; readonly value: number }
  | { readonly kind: "unreadable"; readonly reason: "negative" | "unreadable" };

const MS: Readonly<Record<DurationUnit | "day", number>> = {
  millisecond: 1,
  second: 1000,
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
};

type PartUnit = "day" | "hour" | "minute" | "second";

/** The unit a bare number after a part with `unit` means: minutes after hours ("1h30"). */
const NEXT_UNIT: Readonly<Record<PartUnit, PartUnit | null>> = {
  day: "hour",
  hour: "minute",
  minute: "second",
  second: null,
};

const ENGLISH_UNITS: Readonly<Record<string, PartUnit>> = {
  d: "day",
  day: "day",
  days: "day",
  h: "hour",
  hr: "hour",
  hrs: "hour",
  hour: "hour",
  hours: "hour",
  m: "minute",
  min: "minute",
  mins: "minute",
  minute: "minute",
  minutes: "minute",
  s: "second",
  sec: "second",
  secs: "second",
  second: "second",
  seconds: "second",
};

/** The words a locale writes for each unit, and between parts. */
interface DurationWords {
  readonly units: ReadonlyMap<string, PartUnit>;
  /** Words that join parts ("and", "و"), passed over. */
  readonly joiners: ReadonlySet<string>;
  readonly decimal: string;
}

const wordsByLocale = new Map<string, DurationWords>();

/** Unit words from `Intl.NumberFormat`'s unit style, narrow to long, singular and plural; joiners from `Intl.ListFormat`. */
function wordsOf(locale: Intl.LocalesArgument): DurationWords {
  const key = localeKey(locale);
  const known = wordsByLocale.get(key);
  if (known !== undefined) {
    return known;
  }
  const units = new Map<string, PartUnit>(Object.entries(ENGLISH_UNITS));
  for (const unit of ["day", "hour", "minute", "second"] as const) {
    for (const unitDisplay of ["narrow", "short", "long"] as const) {
      const format = new Intl.NumberFormat(locale, {
        style: "unit",
        unit,
        unitDisplay,
      });
      for (const count of [1, 2, 5]) {
        for (const part of format.formatToParts(count)) {
          if (part.type === "unit") {
            units.set(foldWord(part.value.trim()), unit);
          }
        }
      }
    }
  }
  const joiners = new Set<string>();
  for (const style of ["narrow", "short", "long"] as const) {
    const parts = new Intl.ListFormat(locale, { type: "unit", style })
      .formatToParts(["1", "2", "3"])
      .concat(
        new Intl.ListFormat(locale, {
          type: "conjunction",
          style,
        }).formatToParts(["1", "2"]),
      );
    for (const part of parts) {
      for (const word of part.value.match(/\p{L}+/gu) ?? []) {
        joiners.add(foldWord(word));
      }
    }
  }
  const decimal =
    new Intl.NumberFormat(locale)
      .formatToParts(1.5)
      .find((part) => part.type === "decimal")?.value ?? ".";
  const words = { units, joiners, decimal };
  wordsByLocale.set(key, words);
  return words;
}

const CLOCK = /^(\d+):(\d{2})(?::(\d{2}))?$/;
const BARE = /^\d+(?:\.\d+)?$/;
const PART = /(\d+(?:\.\d+)?)|(\p{L}[\p{L}\p{M}]*\.?)/gu;

/** Milliseconds a units text ("1h 30m", "2d 4h", "1h30") stands for; `null` for text that is not one. */
function unitsMilliseconds(
  text: string,
  words: DurationWords,
  hoursPerDay: number,
): number | null {
  const tokens = [...text.matchAll(PART)];
  if (tokens.length === 0) {
    return null;
  }
  // Only spaces and commas may sit between the numbers and words.
  if (text.replace(PART, "").replace(/[\s,]/g, "") !== "") {
    return null;
  }
  const size = (unit: PartUnit) =>
    unit === "day" ? hoursPerDay * MS.hour : MS[unit];
  let total = 0;
  let pending: number | null = null;
  let last: PartUnit | null = null;
  for (const [, number, word] of tokens) {
    if (number !== undefined) {
      if (pending !== null) {
        return null;
      }
      pending = Number(number);
      continue;
    }
    const folded = foldWord(word ?? "");
    const unit = words.units.get(folded);
    if (unit !== undefined && pending !== null) {
      total += pending * size(unit);
      pending = null;
      last = unit;
    } else if (pending !== null || !words.joiners.has(folded)) {
      return null;
    }
  }
  if (pending !== null) {
    const next = last === null ? null : NEXT_UNIT[last];
    if (next === null) {
      return null;
    }
    total += pending * size(next);
  }
  return last === null ? null : total;
}

/** `ms` rounded half up to the precision, then held in the value unit. */
function toValue(ms: number, options: DurationOptions): number {
  const step = options.precision === "second" ? MS.second : MS.minute;
  const rounded = Math.sign(ms) * Math.round(Math.abs(ms) / step) * step;
  return rounded / MS[options.valueUnit ?? "minute"] + 0;
}

/**
 * Reads a duration: `units` ("1h 30m", "1h30m", "90m", "2d 4h", and "1h30",
 * a bare number after an hour being minutes; unit words in the locale or
 * English, any case; minutes over 59 allowed), `clock` ("1:30", "26:15",
 * seconds optional; minutes and seconds up to 59), or a bare number in
 * `inputUnit` (hours by default: "1.5" is 90 minutes). Digits in any
 * script; the locale's decimal separator or "."; `d` is `hoursPerDay`
 * hours. A sign only with `allowNegative`. The value is rounded half up to
 * the precision and held in `valueUnit`.
 */
export function parseDuration(
  text: string,
  options: DurationOptions = {},
): DurationReading {
  const words = wordsOf(options.locale);
  let clean = cleanDateText(text).replace(/\u{2212}/gu, "-");
  if (words.decimal !== ".") {
    clean = clean.replaceAll(
      new RegExp(
        `(\\d)${words.decimal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\d)`,
        "gu",
      ),
      "$1.$2",
    );
  }
  if (clean === "") {
    return { kind: "empty" };
  }
  const negative = clean.startsWith("-");
  const body = negative ? clean.slice(1).trim() : clean;
  if (negative && options.allowNegative !== true) {
    return { kind: "unreadable", reason: "negative" };
  }
  const ms = millisecondsOf(body, words, options);
  if (ms === null || !Number.isFinite(ms) || ms > Number.MAX_SAFE_INTEGER) {
    return { kind: "unreadable", reason: "unreadable" };
  }
  return { kind: "duration", value: toValue(negative ? -ms : ms, options) };
}

/** Milliseconds an unsigned duration text stands for, as a clock, a bare number or units; `null` for none. */
function millisecondsOf(
  text: string,
  words: DurationWords,
  options: DurationOptions,
): number | null {
  const clock = CLOCK.exec(text);
  if (clock !== null) {
    const [, hours = "0", minutes = "0", seconds = "0"] = clock;
    return Number(minutes) > 59 || Number(seconds) > 59
      ? null
      : Number(hours) * MS.hour +
          Number(minutes) * MS.minute +
          Number(seconds) * MS.second;
  }
  if (BARE.test(text)) {
    return Number(text) * MS[options.inputUnit ?? "hour"];
  }
  return unitsMilliseconds(text, words, options.hoursPerDay ?? 24);
}

/**
 * Writes a duration held in `valueUnit`, rounded to the precision:
 * `"units"` through `Intl.DurationFormat` with `style: "narrow"` ("1h
 * 30m" in `en-US`; hours are not gathered into days), `"clock"` as hours
 * and minutes ("1:30", "26:15", seconds with `precision: "second"`), or
 * `"decimal"` hours with up to two fraction digits ("1.5", "1,5").
 */
export function formatDuration(
  value: number,
  options: DurationOptions = {},
): string {
  const { locale } = options;
  const step = options.precision === "second" ? MS.second : MS.minute;
  const ms = value * MS[options.valueUnit ?? "minute"];
  const size = Math.round(Math.abs(ms) / step) * step;
  const sign = ms < 0 && size > 0 ? -1 : 1;
  const hours = Math.floor(size / MS.hour);
  const minutes = Math.floor((size % MS.hour) / MS.minute);
  const seconds = Math.floor((size % MS.minute) / MS.second);
  switch (options.notation ?? "units") {
    case "units": {
      const parts =
        options.precision === "second" && seconds > 0
          ? { hours, minutes, seconds }
          : { hours, minutes };
      return new Intl.DurationFormat(locale, {
        style: "narrow",
        ...(size === 0 ? { minutesDisplay: "always" } : {}),
      }).format(
        Object.fromEntries(
          Object.entries(parts).map(([unit, count]) => [unit, sign * count]),
        ),
      );
    }
    case "clock": {
      const two = new Intl.NumberFormat(locale, {
        minimumIntegerDigits: 2,
        useGrouping: false,
      });
      const hour = new Intl.NumberFormat(locale, { useGrouping: false });
      const clock = `${hour.format(hours)}:${two.format(minutes)}${
        options.precision === "second" ? `:${two.format(seconds)}` : ""
      }`;
      return sign < 0 ? `-${clock}` : clock;
    }
    case "decimal":
      return new Intl.NumberFormat(locale, {
        maximumFractionDigits: 2,
        useGrouping: false,
      }).format((sign * size) / MS.hour);
  }
}

/** The example an unreadable duration's message gives: 90 minutes as the field writes them. */
function example(options: DurationOptions): string {
  return formatDuration(
    90 / (MS[options.valueUnit ?? "minute"] / MS.minute),
    options,
  );
}

/**
 * A duration field's own reading, `parseDuration` in the field's locale:
 * empty as `null`; "Enter a duration of zero or more" for a sign the
 * field takes none of; "Enter a duration such as 1h 30m" otherwise.
 */
export function durationParser(
  options: DurationOptions = {},
): (text: string, context: ParseContext<number>) => ParseResult<number> {
  return (text, { locale, messages }) => {
    const own = { ...options, locale: options.locale ?? locale };
    const reading = parseDuration(text, own);
    switch (reading.kind) {
      case "empty":
        return parsed(null);
      case "duration":
        return parsed(reading.value);
      case "unreadable":
        return unreadable(
          reading.reason === "negative"
            ? messages.durationNegative
            : messages.durationUnreadable(example(own)),
        );
    }
  };
}

/** A duration field's own writing, the same whatever the purpose: `formatDuration` in the field's locale; `""` for `null`. */
export function durationFormatter(
  options: DurationOptions = {},
): (value: number | null, context: FormatContext<number>) => string {
  return (value, { locale }) =>
    value === null
      ? ""
      : formatDuration(value, { ...options, locale: options.locale ?? locale });
}

/** `value` held in `from`, held in `to` instead: 90 minutes is 1.5 hours. */
export function convertDuration(
  value: number,
  from: DurationUnit,
  to: DurationUnit,
): number {
  return (value * MS[from]) / MS[to];
}

/** A duration past `limit` on `side`, the limit written as the field writes durations, in the validator's locale. */
function durationLimitRule(
  limit: number,
  side: "min" | "max",
  options: DurationOptions,
): Validator<number> {
  return (value, { locale, messages }) => {
    if (value === null || (side === "min" ? value >= limit : value <= limit)) {
      return null;
    }
    const written = formatDuration(limit, {
      ...options,
      locale: options.locale ?? locale,
    });
    return side === "min"
      ? { text: messages.rangeUnderflow(written), code: "rangeUnderflow" }
      : { text: messages.rangeOverflow(written), code: "rangeOverflow" };
  };
}

/**
 * A duration under `min`, held in `options.valueUnit`, is
 * `messages.rangeUnderflow`, "Enter 15m or more", the limit written as
 * the field writes durations. Inclusive; `null` passes.
 */
export function minDurationRule(
  min: number,
  options: DurationOptions = {},
): Validator<number> {
  return durationLimitRule(min, "min", options);
}

/** A duration over `max` is `messages.rangeOverflow`, "Enter 8h or less"; otherwise as `minDurationRule`. */
export function maxDurationRule(
  max: number,
  options: DurationOptions = {},
): Validator<number> {
  return durationLimitRule(max, "max", options);
}

/** What a duration input adds to every event. */
export interface DurationDetails {
  /** The value as display mode writes it; `""` when empty. */
  readonly formatted: string;
  /** The value in minutes, whatever `valueUnit` is; `null` when empty. */
  readonly minutes: number | null;
}

/** What a duration field's events carry. `options` holds the field's locale. */
export function durationDetails(
  state: FieldState<number>,
  options: DurationOptions,
): DurationDetails {
  const { value } = state;
  return {
    formatted: value === null ? "" : formatDuration(value, options),
    minutes:
      value === null
        ? null
        : convertDuration(value, options.valueUnit ?? "minute", "minute"),
  };
}

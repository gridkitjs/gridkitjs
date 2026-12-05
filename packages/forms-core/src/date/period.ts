import type { ChangeCause } from "../field/plan";
import type { FieldState } from "../field/state";
import { localeKey } from "../localeKey";
import type { FormsMessages } from "../messages/formsMessages";
import {
  parsed,
  unreadable,
  type FormatContext,
  type ParseContext,
  type ParseResult,
} from "../parse";
import type { Range } from "../range/range";
import { dateTimeFormat } from "./format";
import {
  dateLayout,
  formatSegments,
  layoutOf,
  segmentIndex,
  segmentSpans,
  segmentValue,
  splitSegments,
  type DateLayout,
  type LayoutShape,
  type SegmentType,
} from "./layout";
import { monthOfName, pivotYear } from "./reading";
import { cleanDateText } from "./text";
import {
  addMonths,
  dateParts,
  epochOfWallClock,
  plainDate,
  plainDateTime,
  type PlainDate,
} from "./values";

/** A month: "2026-11". */
export type MonthPeriod = `${number}-${number}`;
/** A calendar quarter: "2026-Q3". */
export type QuarterPeriod = `${number}-Q${number}`;
/** A calendar year: "2026". */
export type YearPeriod = `${number}`;
/** A fiscal year, named by the year it ends in unless told otherwise: "FY2026". */
export type FiscalYearPeriod = `FY${number}`;
/** A quarter of a fiscal year: "FY2026-Q1". */
export type FiscalQuarterPeriod = `FY${number}-Q${number}`;
/** A month of a fiscal year, P01 to P12: "FY2026-P04". */
export type FiscalMonthPeriod = `FY${number}-P${number}`;

/** How long a period is. */
export type PeriodGranularity =
  "month" | "quarter" | "year" | "fiscalMonth" | "fiscalQuarter" | "fiscalYear";

/** The value type of each granularity. */
export interface PeriodValues {
  readonly month: MonthPeriod;
  readonly quarter: QuarterPeriod;
  readonly year: YearPeriod;
  readonly fiscalMonth: FiscalMonthPeriod;
  readonly fiscalQuarter: FiscalQuarterPeriod;
  readonly fiscalYear: FiscalYearPeriod;
}

/** An accounting or reporting period, as a string: one of `PeriodValues`. */
export type Period<G extends PeriodGranularity = PeriodGranularity> =
  PeriodValues[G];

/** Where a fiscal year starts and how it is named. */
export interface FiscalYear {
  /** The month it starts in, 1 to 12. */
  readonly start: number;
  /** Whether "FY2026" names the year it starts in or the year it ends in. */
  readonly namedBy: "start" | "end";
}

/** The calendar year as a fiscal year: from January, so both namings agree. */
export const CALENDAR_FISCAL_YEAR: FiscalYear = { start: 1, namedBy: "end" };

/** A period's numbers: its year (the fiscal year's name for a fiscal period) and its place in it, from 1. */
export interface PeriodParts {
  readonly granularity: PeriodGranularity;
  readonly year: number;
  readonly index: number;
}

const PATTERNS: Readonly<Record<PeriodGranularity, RegExp>> = {
  month: /^(\d{4})-(\d{2})$/,
  quarter: /^(\d{4})-Q([1-4])$/,
  year: /^(\d{4})$/,
  fiscalMonth: /^FY(\d{4})-P(\d{2})$/,
  fiscalQuarter: /^FY(\d{4})-Q([1-4])$/,
  fiscalYear: /^FY(\d{4})$/,
};

/** How many periods of a granularity a year holds. */
const PER_YEAR: Readonly<Record<PeriodGranularity, number>> = {
  month: 12,
  quarter: 4,
  year: 1,
  fiscalMonth: 12,
  fiscalQuarter: 4,
  fiscalYear: 1,
};

const GRANULARITIES = Object.keys(PATTERNS) as PeriodGranularity[];

function partsOf(text: string): PeriodParts | null {
  for (const granularity of GRANULARITIES) {
    const match = PATTERNS[granularity].exec(text);
    if (match !== null) {
      const year = Number(match[1]);
      const index = Number(match[2] ?? 1);
      return year >= 1 && index >= 1 && index <= PER_YEAR[granularity]
        ? { granularity, year, index }
        : null;
    }
  }
  return null;
}

/**
 * A period's granularity, year and place in that year, from 1: `2026-Q3`
 * is 2026 and 3, `FY2026-P04` fiscal year 2026 and 4. Throws a
 * `RangeError` for text that is not a period.
 */
export function periodParts(period: Period): PeriodParts {
  const parts = partsOf(period);
  if (parts === null) {
    throw new RangeError(`${period} is not a period`);
  }
  return parts;
}

/** The period with these numbers. Throws a `RangeError` for a year outside 1 to 9999. */
function periodFrom<G extends PeriodGranularity>(
  granularity: G,
  year: number,
  index: number,
): Period<G> {
  if (!(year >= 1 && year <= 9999)) {
    throw new RangeError(`${String(year)} is outside the years 1 to 9999`);
  }
  const y = String(year).padStart(4, "0");
  const texts: Record<PeriodGranularity, string> = {
    month: `${y}-${String(index).padStart(2, "0")}`,
    quarter: `${y}-Q${String(index)}`,
    year: y,
    fiscalMonth: `FY${y}-P${String(index).padStart(2, "0")}`,
    fiscalQuarter: `FY${y}-Q${String(index)}`,
    fiscalYear: `FY${y}`,
  };
  return texts[granularity] as Period<G>;
}

/** `text` as a period of `granularity` when it is one in canonical form ("2026-11", "FY2026-P04"); `null` otherwise. */
export function toPeriod<G extends PeriodGranularity>(
  text: string,
  granularity: G,
): Period<G> | null {
  const parts = partsOf(text);
  return parts?.granularity === granularity ? (text as Period<G>) : null;
}

/** Whether `value` is a period in canonical form, of `granularity` when given. */
export function isPeriod(
  value: unknown,
  granularity?: PeriodGranularity,
): value is Period {
  if (typeof value !== "string") {
    return false;
  }
  const parts = partsOf(value);
  return (
    parts !== null &&
    (granularity === undefined || parts.granularity === granularity)
  );
}

/** A period's granularity. Throws a `RangeError` for text that is not a period. */
export function periodGranularity(period: Period): PeriodGranularity {
  return periodParts(period).granularity;
}

/**
 * Negative when `a` comes first, 0 for the same period, positive after,
 * for two periods of one granularity; periods of different granularities
 * are ordered by their text.
 */
export function comparePeriods(a: Period, b: Period): number {
  const left = periodParts(a);
  const right = periodParts(b);
  if (left.granularity !== right.granularity) {
    return a < b ? -1 : 1;
  }
  return left.year - right.year || left.index - right.index;
}

/** The period `count` periods after `period` (before, when negative). */
export function addPeriods<G extends PeriodGranularity>(
  period: Period<G>,
  count: number,
): Period<G> {
  const { granularity, year, index } = periodParts(period);
  const size = PER_YEAR[granularity];
  const place = year * size + index - 1 + count;
  return periodFrom(
    granularity as G,
    Math.floor(place / size),
    (place % size) + 1,
  );
}

/** The first day of the fiscal year named `name`. */
function fiscalStart(name: number, fiscal: FiscalYear): PlainDate {
  const year = fiscal.namedBy === "end" && fiscal.start > 1 ? name - 1 : name;
  return plainDate(year, fiscal.start, 1);
}

/**
 * The days a period covers, half-open: `2026-11` is [2026-11-01,
 * 2026-12-01). A fiscal period counts from `fiscal`'s start month: with an
 * April start named by the year it ends in, `FY2026` is [2025-04-01,
 * 2026-04-01) and `FY2026-P04` is July 2025.
 */
export function periodRange(
  period: Period,
  fiscal: FiscalYear = CALENDAR_FISCAL_YEAR,
): Range<PlainDate> {
  const { granularity, year, index } = periodParts(period);
  const months = (start: PlainDate, count: number) => ({
    start,
    end: addMonths(start, count),
  });
  switch (granularity) {
    case "month":
      return months(plainDate(year, index, 1), 1);
    case "quarter":
      return months(plainDate(year, (index - 1) * 3 + 1, 1), 3);
    case "year":
      return months(plainDate(year, 1, 1), 12);
    case "fiscalMonth":
      return months(addMonths(fiscalStart(year, fiscal), index - 1), 1);
    case "fiscalQuarter":
      return months(addMonths(fiscalStart(year, fiscal), (index - 1) * 3), 3);
    case "fiscalYear":
      return months(fiscalStart(year, fiscal), 12);
  }
}

/** The period of `granularity` that `date` falls in. */
export function periodOf<G extends PeriodGranularity>(
  date: PlainDate,
  granularity: G,
  fiscal: FiscalYear = CALENDAR_FISCAL_YEAR,
): Period<G> {
  const { year, month } = dateParts(date);
  const intoYear = (month - fiscal.start + 12) % 12;
  const startYear = month >= fiscal.start ? year : year - 1;
  const name =
    fiscal.namedBy === "end" && fiscal.start > 1 ? startYear + 1 : startYear;
  switch (granularity) {
    case "month":
      return periodFrom(granularity, year, month);
    case "quarter":
      return periodFrom(granularity, year, Math.floor((month - 1) / 3) + 1);
    case "year":
      return periodFrom(granularity, year, 1);
    case "fiscalMonth":
      return periodFrom(granularity, name, intoYear + 1);
    case "fiscalQuarter":
      return periodFrom(granularity, name, Math.floor(intoYear / 3) + 1);
    default:
      return periodFrom(granularity, name, 1);
  }
}

/** The segment holding a granularity's place in its year. */
const PLACE_SEGMENT: Readonly<Record<PeriodGranularity, SegmentType | null>> = {
  month: "month",
  quarter: "quarter",
  year: null,
  fiscalMonth: "period",
  fiscalQuarter: "quarter",
  fiscalYear: null,
};

/** How a period field lays out its segments. */
export interface PeriodLayoutOptions {
  readonly locale: Intl.LocalesArgument;
  readonly granularity: PeriodGranularity;
  /** The digits segments show; the locale's by default. */
  readonly numberingSystem?: string | undefined;
}

const periodLayouts = new WeakMap<FormsMessages, Map<string, DateLayout>>();

/**
 * How a period field lays out its segments: a month as the locale writes
 * a month and year (`11/2026`, `2026/11`), a year alone, and the others
 * with the messages' prefixes as literals: `Q3 2026`, `FY2026`,
 * `FY2026 Q1`, `FY2026 P04`.
 */
export function periodLayout(
  options: PeriodLayoutOptions,
  messages: FormsMessages,
): DateLayout {
  const { granularity, locale, numberingSystem } = options;
  if (granularity === "month" || granularity === "year") {
    return dateLayout(
      { locale, fields: granularity, numberingSystem },
      messages,
    );
  }
  const key = [localeKey(locale), granularity, numberingSystem ?? ""].join("|");
  let named = periodLayouts.get(messages);
  if (named === undefined) {
    named = new Map();
    periodLayouts.set(messages, named);
  }
  let layout = named.get(key);
  if (layout === undefined) {
    const years = dateLayout(
      { locale, fields: "year", numberingSystem },
      messages,
    );
    const literal = (text: string) => ({ kind: "literal", text }) as const;
    const segment = (type: SegmentType) => ({ kind: "segment", type }) as const;
    const fiscalYear = [literal(messages.fiscalYearPrefix), segment("year")];
    const parts: LayoutShape["parts"] =
      granularity === "quarter"
        ? [
            literal(messages.periodQuarterPrefix),
            segment("quarter"),
            literal(" "),
            segment("year"),
          ]
        : granularity === "fiscalYear"
          ? fiscalYear
          : granularity === "fiscalQuarter"
            ? [
                ...fiscalYear,
                literal(` ${messages.periodQuarterPrefix}`),
                segment("quarter"),
              ]
            : [
                ...fiscalYear,
                literal(` ${messages.fiscalPeriodPrefix}`),
                segment("period"),
              ];
    layout = layoutOf(
      {
        parts,
        widths: { quarter: 1, period: 2 },
        hourCycle: null,
        dayPeriods: years.dayPeriods,
        digits: years.digits,
      },
      messages,
    );
    named.set(key, layout);
  }
  return layout;
}

/** A period written in its layout's segments: "11/2026", "Q3 2026", "FY2026 P04". */
export function formatPeriodSegments(
  layout: DateLayout,
  period: Period,
): string {
  const { granularity, year, index } = periodParts(period);
  const place = PLACE_SEGMENT[granularity];
  return formatSegments(
    layout,
    place === null ? { year } : { year, [place]: index },
  );
}

/**
 * A period as display mode writes it: a month by `Intl` ("November
 * 2026"), a year by `Intl`, the others with the messages' prefixes and the
 * locale's digits ("Q3 2026", "FY2026", "FY2026 Q1", "FY2026 P04").
 */
export function formatPeriod(
  period: Period,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): string {
  const { granularity, year, index } = periodParts(period);
  const at = epochOfWallClock(
    plainDateTime(
      plainDate(year, granularity === "month" ? index : 1, 1),
      "00:00",
    ),
  );
  if (granularity === "month" || granularity === "year") {
    return dateTimeFormat(locale, {
      ...(granularity === "month" ? { month: "long" } : {}),
      year: "numeric",
      timeZone: "UTC",
    }).format(at);
  }
  const digits = new Intl.NumberFormat(locale, { useGrouping: false });
  const number = (value: number, width = 1) =>
    digits.format(value).padStart(width, digits.format(0));
  const fiscalYear = `${messages.fiscalYearPrefix}${number(year, 4)}`;
  switch (granularity) {
    case "quarter":
      return `${messages.periodQuarterPrefix}${number(index)} ${number(year, 4)}`;
    case "fiscalYear":
      return fiscalYear;
    case "fiscalQuarter":
      return `${fiscalYear} ${messages.periodQuarterPrefix}${number(index)}`;
    default:
      return `${fiscalYear} ${messages.fiscalPeriodPrefix}${number(index, 2)}`;
  }
}

/** Whether a granularity's periods are whole years, which a picker shows twelve at a time. */
function isYearly(granularity: PeriodGranularity): boolean {
  return PER_YEAR[granularity] === 1;
}

/** How many years a period picker's previous and next buttons move: 1, or 12 for years. */
export function periodPageYears(granularity: PeriodGranularity): number {
  return isYearly(granularity) ? 12 : 1;
}

/**
 * The periods a picker shows together on the page that holds `year`: that
 * year's months, quarters or fiscal periods, or for a year granularity the
 * twelve years around it (2017 to 2028 for 2026), within 1 to 9999.
 */
export function periodPage<G extends PeriodGranularity>(
  granularity: G,
  year: number,
): readonly Period<G>[] {
  if (isYearly(granularity)) {
    const first = year - ((year - 1) % 12);
    return Array.from({ length: 12 }, (_, offset) => first + offset)
      .filter((listed) => listed <= 9999)
      .map((listed) => periodFrom(granularity, listed, 1));
  }
  return Array.from({ length: PER_YEAR[granularity] }, (_, offset) =>
    periodFrom(granularity, year, offset + 1),
  );
}

/**
 * A period as a picker's button writes it, without the year its page
 * names: a month's short name by `Intl` ("Nov"), "Q3", "P04", or a year
 * ("2026", "FY2026"), in the locale's digits.
 */
export function formatPeriodPlace(
  period: Period,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): string {
  const { granularity, index } = periodParts(period);
  const number = (value: number, width: number) =>
    new Intl.NumberFormat(locale, {
      useGrouping: false,
      minimumIntegerDigits: width,
    }).format(value);
  switch (granularity) {
    case "month":
      return dateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(
        epochOfWallClock(plainDateTime(plainDate(2026, index, 1), "00:00")),
      );
    case "quarter":
    case "fiscalQuarter":
      return `${messages.periodQuarterPrefix}${number(index, 1)}`;
    case "fiscalMonth":
      return `${messages.fiscalPeriodPrefix}${number(index, 2)}`;
    default:
      return formatPeriod(period, locale, messages);
  }
}

/**
 * The title of a period picker's page that holds `year`: the year
 * ("2026", "FY2026"), or for a year granularity its first and last years
 * ("2017 – 2028").
 */
export function formatPeriodPage(
  granularity: PeriodGranularity,
  year: number,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): string {
  const page = periodPage(granularity, year);
  const first = page[0];
  const last = page.at(-1);
  if (first === undefined || last === undefined) {
    return "";
  }
  if (isYearly(granularity)) {
    return `${formatPeriod(first, locale, messages)} – ${formatPeriod(last, locale, messages)}`;
  }
  const fiscal = granularity.startsWith("fiscal");
  return formatPeriod(
    periodFrom(fiscal ? "fiscalYear" : "year", year, 1),
    locale,
    messages,
  );
}

/** How a period field reads and writes. */
export interface PeriodFieldOptions<G extends PeriodGranularity = "month"> {
  readonly granularity: G;
  /** The fiscal year's start and naming; the calendar year by default. */
  readonly fiscalYear?: FiscalYear | undefined;
  /** The field's locale unless given. */
  readonly locale?: Intl.LocalesArgument;
  readonly numberingSystem?: string | undefined;
  /** Today in the field's zone: `t`, `+1` and `-1` count from its period, and the year pivot. */
  readonly today: () => PlainDate;
  /** `t`, `+1` and `-1` for this, next and previous period; on by default. */
  readonly shortcuts?: boolean | undefined;
  /** The segment the user is typing in, if any: a short year there is not pivoted yet. */
  readonly activeSegment?: (() => number | null) | undefined;
}

/** What a period text reads as. */
type PeriodReading<G extends PeriodGranularity> =
  | { readonly kind: "empty" }
  | { readonly kind: "period"; readonly period: Period<G> }
  | {
      readonly kind: "unreadable";
      readonly reason: "incomplete" | "yearDigits" | "unreadable";
    };

const UNREADABLE = { kind: "unreadable", reason: "unreadable" } as const;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A year typed with one, two or four digits; `null` otherwise. */
function yearOf(text: string, today: PlainDate): number | null {
  if (text.length === 4) {
    return Number(text);
  }
  return text.length === 1 || text.length === 2
    ? pivotYear(Number(text), { today })
    : null;
}

/** A period from a typed year and place, or unreadable when either is wrong. */
function readingOf<G extends PeriodGranularity>(
  granularity: G,
  yearText: string,
  place: number,
  today: PlainDate,
): PeriodReading<G> {
  const year = yearOf(yearText, today);
  if (year === null || place < 1 || place > PER_YEAR[granularity]) {
    return yearText.length === 3
      ? { kind: "unreadable", reason: "yearDigits" }
      : UNREADABLE;
  }
  return { kind: "period", period: periodFrom(granularity, year, place) };
}

/**
 * The patterns a pasted period reads by, each giving the year and the
 * place in that order of groups, or the reverse (`placeFirst`).
 */
function pastePatterns(
  granularity: PeriodGranularity,
  messages: FormsMessages,
): readonly { readonly pattern: RegExp; readonly placeFirst: boolean }[] {
  const prefix = (ascii: string, own: string) =>
    `(?:${escapeRegExp(ascii)}|${escapeRegExp(own.toUpperCase())})`;
  const q = prefix("Q", messages.periodQuarterPrefix);
  const fy = prefix("FY", messages.fiscalYearPrefix);
  const p = prefix("P", messages.fiscalPeriodPrefix);
  const year = String.raw`(\d{4}|\d{1,2})`;
  const gap = String.raw`\s*[-/ ]?\s*`;
  const rule = (text: string, placeFirst = false) => ({
    pattern: new RegExp(`^${text}$`, "u"),
    placeFirst,
  });
  switch (granularity) {
    case "quarter":
      return [
        rule(`${year}${gap}${q}\\s*([1-4])`),
        rule(`${q}\\s*([1-4])${gap}${year}`, true),
        rule(`([1-4])\\s*${q}${gap}${year}`, true),
      ];
    case "fiscalYear":
      return [rule(`${fy}\\s*${year}`)];
    case "fiscalQuarter":
      return [
        rule(`${fy}\\s*${year}${gap}${q}\\s*([1-4])`),
        rule(`${q}\\s*([1-4])${gap}${fy}\\s*${year}`, true),
      ];
    case "fiscalMonth":
      return [
        rule(`${fy}\\s*${year}${gap}${p}\\s*(\\d{1,2})`),
        rule(`${p}\\s*(\\d{1,2})${gap}${fy}\\s*${year}`, true),
      ];
    default:
      return [];
  }
}

/** A month and year pasted: "2026-11", "11/2026", "11/26", "Nov 2026", "November 2026". */
function readMonth(
  text: string,
  layout: DateLayout,
  locale: Intl.LocalesArgument,
  today: PlainDate,
): PeriodReading<"month"> {
  const numbers = /^(\d{1,4})\s*[-/. ]\s*(\d{1,4})$/u.exec(text);
  if (numbers !== null) {
    const [, first = "", second = ""] = numbers;
    const yearFirst =
      first.length === 4 ||
      (second.length !== 4 &&
        segmentIndex(layout, "year") < segmentIndex(layout, "month"));
    return yearFirst
      ? readingOf("month", first, Number(second), today)
      : readingOf("month", second, Number(first), today);
  }
  const named = /^(\p{L}[\p{L}\p{M}]*\.?)\s*,?\s*(\d{1,4})$/u.exec(text);
  const month = named?.[1] === undefined ? null : monthOfName(named[1], locale);
  return month === null
    ? UNREADABLE
    : readingOf("month", named?.[2] ?? "", month, today);
}

/**
 * Pasted or free period text read whole: the shortcuts (`t` this period,
 * `+1` the next, `-1` the previous), the canonical form, and the common
 * ways to write each granularity (`Q3 2026`, `3Q2026`, `FY26 P4`,
 * `Nov 2026`); one- and two-digit years pivot.
 */
function readPeriodText<G extends PeriodGranularity>(
  text: string,
  options: PeriodFieldOptions<G>,
  layout: DateLayout,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): PeriodReading<G> {
  const { granularity } = options;
  const today = options.today();
  const clean = cleanDateText(text).toUpperCase();
  if (clean === "") {
    return { kind: "empty" };
  }
  const current = periodOf(today, granularity, options.fiscalYear);
  if (options.shortcuts !== false) {
    const shortcut = /^(?:(T)|([+\-\u{2212}])(\d+))$/u.exec(clean);
    if (shortcut !== null) {
      const [, , sign, count = "0"] = shortcut;
      return {
        kind: "period",
        period: addPeriods(current, Number(count) * (sign === "+" ? 1 : -1)),
      };
    }
  }
  const canonical = toPeriod(clean, granularity);
  if (canonical !== null) {
    return { kind: "period", period: canonical };
  }
  if (granularity === "year") {
    return /^\d{1,4}$/.test(clean)
      ? readingOf(granularity, clean, 1, today)
      : UNREADABLE;
  }
  if (granularity === "month") {
    return readMonth(clean, layout, locale, today) as PeriodReading<G>;
  }
  for (const { pattern, placeFirst } of pastePatterns(granularity, messages)) {
    const match = pattern.exec(clean);
    if (match !== null) {
      const [, first = "", second = ""] = match;
      const [yearText, place] = placeFirst ? [second, first] : [first, second];
      return readingOf(granularity, yearText, Number(place || 1), today);
    }
  }
  return UNREADABLE;
}

/** Segment texts read strictly: empty, incomplete while a segment is empty or the year is being typed, or the period. */
function readPeriodSegments<G extends PeriodGranularity>(
  texts: readonly string[],
  options: PeriodFieldOptions<G>,
  layout: DateLayout,
): PeriodReading<G> {
  if (texts.every((text) => text === "")) {
    return { kind: "empty" };
  }
  const yearIndex = segmentIndex(layout, "year");
  const yearText = texts[yearIndex] ?? "";
  if (
    texts.some((text) => text === "") ||
    (options.activeSegment?.() === yearIndex && yearText.length < 4)
  ) {
    return { kind: "unreadable", reason: "incomplete" };
  }
  const place = PLACE_SEGMENT[options.granularity];
  const placeIndex = place === null ? -1 : segmentIndex(layout, place);
  const year = String(segmentValue(layout, yearIndex, yearText) ?? "").padStart(
    yearText.length,
    "0",
  );
  return readingOf(
    options.granularity,
    year,
    placeIndex < 0
      ? 1
      : (segmentValue(layout, placeIndex, texts[placeIndex] ?? "") ?? 0),
    options.today(),
  );
}

function layoutFor<G extends PeriodGranularity>(
  options: PeriodFieldOptions<G>,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): DateLayout {
  return periodLayout(
    {
      locale: options.locale ?? locale,
      granularity: options.granularity,
      numberingSystem: options.numberingSystem,
    },
    messages,
  );
}

function readPeriod<G extends PeriodGranularity>(
  text: string,
  options: PeriodFieldOptions<G>,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): PeriodReading<G> {
  const layout = layoutFor(options, locale, messages);
  const texts = splitSegments(layout, text);
  if (texts !== null) {
    const strict = readPeriodSegments(texts, options, layout);
    if (strict.kind !== "unreadable" || strict.reason !== "unreadable") {
      return strict;
    }
  }
  return readPeriodText(
    text,
    options,
    layout,
    options.locale ?? locale,
    messages,
  );
}

/**
 * A period field's own reading: its segments strictly, pasted and free
 * text leniently (shortcuts, the canonical form, `Q3 2026`, `FY26 P4`,
 * `Nov 2026`); empty as `null`. Text that is no period says "Enter a
 * period such as Q4 2026", the current period in the field's segments.
 */
export function periodParser<G extends PeriodGranularity>(
  options: PeriodFieldOptions<G>,
): (text: string, context: ParseContext<Period<G>>) => ParseResult<Period<G>> {
  return (text, { locale, messages }) => {
    const reading = readPeriod(text, options, locale, messages);
    switch (reading.kind) {
      case "empty":
        return parsed(null);
      case "period":
        return parsed(reading.period);
      case "unreadable": {
        if (reading.reason === "incomplete") {
          return unreadable(messages.dateIncomplete);
        }
        if (reading.reason === "yearDigits") {
          return unreadable(messages.dateYearDigits);
        }
        const example = formatPeriodSegments(
          layoutFor(options, locale, messages),
          periodOf(options.today(), options.granularity, options.fiscalYear),
        );
        return unreadable(messages.periodUnreadable(example));
      }
    }
  };
}

/** A period field's own writing: the period in its segments, whatever the purpose; `""` for `null`. */
export function periodFormatter<G extends PeriodGranularity>(
  options: Pick<
    PeriodFieldOptions<G>,
    "granularity" | "locale" | "numberingSystem"
  >,
): (value: Period<G> | null, context: FormatContext<Period<G>>) => string {
  return (value, { locale, messages }) =>
    value === null
      ? ""
      : formatPeriodSegments(
          periodLayout(
            {
              locale: options.locale ?? locale,
              granularity: options.granularity,
              numberingSystem: options.numberingSystem,
            },
            messages,
          ),
          value,
        );
}

/** What a period input adds to every event. */
export interface PeriodDetails {
  /** The days the period covers, half-open. `null` when empty. */
  readonly range: Range<PlainDate> | null;
  /** The value as display mode writes it; `""` when empty. */
  readonly formatted: string;
  /** The segment the edit was in; `null` for a paste, a pick or a change from code. */
  readonly segment: "year" | "month" | "quarter" | "period" | null;
}

/** What a period field's events carry, for its state and the event's cause. */
export function periodDetails<G extends PeriodGranularity>(
  state: FieldState<Period<G>>,
  cause: ChangeCause<unknown> | null,
  options: PeriodFieldOptions<G> & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): PeriodDetails {
  const { value } = state;
  const { locale, messages } = options;
  const layout = layoutFor(options, locale, messages);
  const text =
    state.draft.kind === "text"
      ? state.draft.text
      : value === null
        ? ""
        : formatPeriodSegments(layout, value);
  const at = cause?.input?.selectionStart ?? null;
  const spans =
    at === null || cause?.source === "paste" || cause?.source === "drop"
      ? null
      : segmentSpans(layout, text);
  const index =
    spans === null || at === null
      ? -1
      : spans.findIndex(([start, end]) => start <= at && at <= end);
  const type = layout.segments[index]?.type;
  return {
    range: value === null ? null : periodRange(value, options.fiscalYear),
    formatted: value === null ? "" : formatPeriod(value, locale, messages),
    segment:
      type === "year" ||
      type === "month" ||
      type === "quarter" ||
      type === "period"
        ? type
        : null,
  };
}

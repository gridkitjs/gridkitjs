import { localeKey } from "../localeKey";
import type { FormsMessages } from "../messages/formsMessages";
import { digitValue, isDigit } from "../number/digits";
import { dateTimeFormat } from "./format";
import { foldWord } from "./text";

/** A segment of a date, time or date-time field. */
export type DateSegmentType =
  "year" | "month" | "day" | "hour" | "minute" | "second" | "dayPeriod";

/** Any segment a field types in: a date's, or a period's quarter or fiscal period. */
export type SegmentType = DateSegmentType | "quarter" | "period";

/** One segment of a layout. */
export interface DateSegment {
  readonly type: SegmentType;
  /** The lowest and highest value it takes: month 1 to 12, hour 1 to 12 in a 12-hour cycle, 0 and 1 for the day period. */
  readonly min: number;
  readonly max: number;
  /** Characters it is shown with once left: 2 for "03", 1 for "3", 4 for a year. */
  readonly width: number;
  /** Shown while empty: "mm", "dd", "yyyy", "--" (messages). */
  readonly placeholder: string;
  /** Read with the field's label: "month" (messages). */
  readonly label: string;
}

/** One part of a layout: a segment (by its index in `segments`), or text drawn between them. */
export type DateLayoutPart =
  | { readonly kind: "segment"; readonly index: number }
  | { readonly kind: "literal"; readonly text: string };

/** How a field lays out its segments in a locale. */
export interface DateLayout {
  /** In the order `Intl.DateTimeFormat#formatToParts` gives them. */
  readonly parts: readonly DateLayoutPart[];
  /** The segments alone, in typing order. */
  readonly segments: readonly DateSegment[];
  readonly hourCycle: "h11" | "h12" | "h23" | "h24" | null;
  /** The locale's two day-period texts, morning first ("AM", "PM"). */
  readonly dayPeriods: readonly [string, string];
  /** The ten digits the locale writes, "0" to "9" first. */
  readonly digits: string;
}

/** What a field's layout is made for. */
export type DateLayoutFields = "date" | "time" | "dateTime" | "month" | "year";

export interface DateLayoutOptions {
  readonly locale: Intl.LocalesArgument;
  readonly fields: DateLayoutFields;
  /** The locale's hour cycle unless given. */
  readonly hourCycle?: "h12" | "h23" | undefined;
  /** `"minute"` by default; `"second"` adds a seconds segment. */
  readonly precision?: "minute" | "second" | undefined;
  /** The digits segments show; the locale's by default. */
  readonly numberingSystem?: string | undefined;
}

/** A layout before its segments are named by the messages. */
export interface LayoutShape {
  readonly parts: readonly (
    | { readonly kind: "segment"; readonly type: SegmentType }
    | { readonly kind: "literal"; readonly text: string }
  )[];
  readonly widths: Partial<Record<SegmentType, number>>;
  readonly hourCycle: DateLayout["hourCycle"];
  readonly dayPeriods: readonly [string, string];
  readonly digits: string;
}

const SEGMENT_TYPES: ReadonlySet<string> = new Set<SegmentType>([
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "second",
  "dayPeriod",
]);

function isSegmentType(type: string): type is DateSegmentType {
  return SEGMENT_TYPES.has(type);
}

/** 14 March 2026, 15:05:09, the moment a layout is read from. */
const SAMPLE = Date.UTC(2026, 2, 14, 15, 5, 9);
/** 2 January 2026, 03:04:05: one-digit values, to see which segments pad. */
const SHORT_SAMPLE = Date.UTC(2026, 0, 2, 3, 4, 5);
const MORNING = Date.UTC(2026, 0, 2, 3);

function intlOptions(options: DateLayoutOptions): Intl.DateTimeFormatOptions {
  const date: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  };
  const time: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    ...(options.precision === "second" ? { second: "2-digit" } : {}),
    ...(options.hourCycle === undefined
      ? {}
      : { hourCycle: options.hourCycle }),
  };
  const fields: Record<DateLayoutFields, Intl.DateTimeFormatOptions> = {
    date,
    time,
    dateTime: { ...date, ...time },
    month: { year: "numeric", month: "2-digit" },
    year: { year: "numeric" },
  };
  return {
    ...fields[options.fields],
    timeZone: "UTC",
    ...(options.numberingSystem === undefined
      ? {}
      : { numberingSystem: options.numberingSystem }),
  };
}

/** The ten digits of `numberingSystem`, "0" to "9". */
function digitsOf(numberingSystem: string): string {
  const format = new Intl.NumberFormat("en", {
    numberingSystem,
    useGrouping: false,
  });
  return Array.from({ length: 10 }, (_, digit) => format.format(digit)).join(
    "",
  );
}

/** The day-period texts `locale` writes beside a 12-hour hour. */
function dayPeriodsOf(
  locale: Intl.LocalesArgument,
  numberingSystem: string,
): readonly [string, string] {
  const format = dateTimeFormat(locale, {
    hour: "numeric",
    hourCycle: "h12",
    timeZone: "UTC",
    numberingSystem,
  });
  const text = (moment: number) =>
    format.formatToParts(moment).find((part) => part.type === "dayPeriod")
      ?.value ?? "";
  return [text(MORNING) || "AM", text(SAMPLE) || "PM"];
}

function readShape(options: DateLayoutOptions): LayoutShape {
  const format = dateTimeFormat(options.locale, intlOptions(options));
  const resolved = format.resolvedOptions();
  const parts: LayoutShape["parts"][number][] = [];
  for (const part of format.formatToParts(SAMPLE)) {
    if (part.type === "literal") {
      const last = parts.at(-1);
      if (last?.kind === "literal") {
        parts[parts.length - 1] = {
          kind: "literal",
          text: last.text + part.value,
        };
      } else {
        parts.push({ kind: "literal", text: part.value });
      }
    } else if (isSegmentType(part.type)) {
      parts.push({ kind: "segment", type: part.type });
    }
  }
  const widths: Partial<Record<SegmentType, number>> = {};
  for (const part of format.formatToParts(SHORT_SAMPLE)) {
    if (isSegmentType(part.type)) {
      widths[part.type] = part.value.length;
    }
  }
  return {
    parts,
    widths,
    hourCycle: resolved.hourCycle ?? null,
    dayPeriods: dayPeriodsOf(options.locale, resolved.numberingSystem),
    digits: digitsOf(resolved.numberingSystem),
  };
}

/** The range a segment of `type` takes in a layout with `hourCycle`. */
function rangeOf(
  type: SegmentType,
  hourCycle: DateLayout["hourCycle"],
): readonly [number, number] {
  switch (type) {
    case "year":
      return [1, 9999];
    case "month":
    case "period":
      return [1, 12];
    case "day":
      return [1, 31];
    case "quarter":
      return [1, 4];
    case "dayPeriod":
      return [0, 1];
    case "minute":
    case "second":
      return [0, 59];
    case "hour":
      switch (hourCycle) {
        case "h11":
          return [0, 11];
        case "h12":
          return [1, 12];
        case "h24":
          return [1, 24];
        default:
          return [0, 23];
      }
  }
}

/** Names a shape's segments from `messages`, making the layout. */
export function layoutOf(
  shape: LayoutShape,
  messages: FormsMessages,
): DateLayout {
  const segments: DateSegment[] = [];
  const parts = shape.parts.map((part): DateLayoutPart => {
    if (part.kind === "literal") {
      return part;
    }
    const [min, max] = rangeOf(part.type, shape.hourCycle);
    const width =
      part.type === "year"
        ? 4
        : part.type === "dayPeriod"
          ? Math.max(...shape.dayPeriods.map((text) => text.length))
          : Math.max(shape.widths[part.type] ?? 2, 1);
    segments.push({
      type: part.type,
      min,
      max,
      width,
      placeholder: messages.dateSegmentPlaceholder(part.type),
      label: messages.dateSegmentName(part.type),
    });
    return { kind: "segment", index: segments.length - 1 };
  });
  return {
    parts,
    segments,
    hourCycle: shape.hourCycle,
    dayPeriods: shape.dayPeriods,
    digits: shape.digits,
  };
}

/** Shapes already read, by locale and options: reading one builds several formatters. */
const shapes = new Map<string, LayoutShape>();
/** Layouts already named, per messages object. */
const layouts = new WeakMap<FormsMessages, Map<string, DateLayout>>();

/**
 * How a field lays out its segments in a locale, read from
 * `Intl.DateTimeFormat#formatToParts` for a sample moment (14 March 2026,
 * 15:05:09): each year, month, day, hour, minute, second or day-period
 * part becomes a segment, each literal the text drawn between them, in
 * the order the engine gives. Whether a segment pads is read from a second
 * sample with one-digit values, so `en-US` hours stay unpadded ("3:05 PM").
 * Nothing is written per locale: each engine shows its own. Gregorian
 * only. Cached per locale, options and messages.
 */
export function dateLayout(
  options: DateLayoutOptions,
  messages: FormsMessages,
): DateLayout {
  const key = [
    localeKey(options.locale),
    options.fields,
    options.hourCycle ?? "",
    options.precision ?? "",
    options.numberingSystem ?? "",
  ].join("|");
  let named = layouts.get(messages);
  if (named === undefined) {
    named = new Map();
    layouts.set(messages, named);
  }
  let layout = named.get(key);
  if (layout === undefined) {
    let shape = shapes.get(key);
    if (shape === undefined) {
      shape = readShape(options);
      shapes.set(key, shape);
    }
    layout = layoutOf(shape, messages);
    named.set(key, layout);
  }
  return layout;
}

/** The index of the first segment of `type`, or -1. */
export function segmentIndex(layout: DateLayout, type: SegmentType): number {
  return layout.segments.findIndex((segment) => segment.type === type);
}

/** `value` written in the layout's digits, padded to `width`. */
export function writeDigits(
  layout: DateLayout,
  value: number,
  width: number,
): string {
  return String(value)
    .padStart(width, "0")
    .replace(/\d/g, (digit) => layout.digits[Number(digit)] ?? digit);
}

/**
 * Segment `index` written for `value`: digits in the layout's digits,
 * padded to the segment's width; a day period's text for 0 or 1.
 */
export function writeSegment(
  layout: DateLayout,
  index: number,
  value: number,
): string {
  const segment = layout.segments[index];
  if (segment === undefined) {
    return "";
  }
  return segment.type === "dayPeriod"
    ? layout.dayPeriods[value === 0 ? 0 : 1]
    : writeDigits(layout, value, segment.width);
}

/** The day period `text` names: 0 for the morning, 1 for the afternoon; the locale's texts or `a`, `am`, `p`, `pm`. */
export function dayPeriodOf(layout: DateLayout, text: string): 0 | 1 | null {
  const folded = foldWord(text).replace(/\./g, "");
  const [morning, afternoon] = layout.dayPeriods.map((period) =>
    foldWord(period).replace(/\./g, ""),
  );
  if (folded === "") {
    return null;
  }
  if (folded === morning || folded === "am" || folded === "a") {
    return 0;
  }
  if (folded === afternoon || folded === "pm" || folded === "p") {
    return 1;
  }
  return null;
}

/** The number segment `index`'s text holds, digits in any script; `null` while empty or for text that is not its value. */
export function segmentValue(
  layout: DateLayout,
  index: number,
  text: string,
): number | null {
  const segment = layout.segments[index];
  if (segment === undefined || text === "") {
    return null;
  }
  if (segment.type === "dayPeriod") {
    return dayPeriodOf(layout, text);
  }
  let value = 0;
  for (const char of text) {
    if (!isDigit(char)) {
      return null;
    }
    value = value * 10 + digitValue(char);
  }
  return value;
}

/** How many digits segment `index` takes at most: 4 for a year, 2 for a month. */
export function maxDigits(layout: DateLayout, index: number): number {
  const segment = layout.segments[index];
  return segment === undefined ? 0 : String(segment.max).length;
}

/**
 * The field's text for these segment texts: joined by the layout's
 * literals, an empty segment written as nothing ("03//2026"), and `""`
 * when every segment is empty.
 */
export function joinSegments(
  layout: DateLayout,
  texts: readonly string[],
): string {
  if (texts.every((text) => text === "")) {
    return "";
  }
  return layout.parts
    .map((part) =>
      part.kind === "literal" ? part.text : (texts[part.index] ?? ""),
    )
    .join("");
}

/** An hour of the day (0 to 23) as an hour segment in `hourCycle` shows it: 15 is 3 in a 12-hour cycle. */
export function shownHour(
  hour: number,
  hourCycle: DateLayout["hourCycle"],
): number {
  switch (hourCycle) {
    case "h12":
      return hour % 12 === 0 ? 12 : hour % 12;
    case "h11":
      return hour % 12;
    case "h24":
      return hour === 0 ? 24 : hour;
    default:
      return hour;
  }
}

/** The field's text for each segment type's number: written and joined; a segment with no number stays empty. */
export function formatSegments(
  layout: DateLayout,
  values: Partial<Record<SegmentType, number>>,
): string {
  return joinSegments(
    layout,
    layout.segments.map((segment, index) => {
      const value = values[segment.type];
      return value === undefined ? "" : writeSegment(layout, index, value);
    }),
  );
}

/** The length of the segment text at `position` in `text`, or -1 when none fits. */
function segmentLength(
  layout: DateLayout,
  index: number,
  text: string,
  position: number,
): number {
  const segment = layout.segments[index];
  if (segment?.type === "dayPeriod") {
    const match = layout.dayPeriods
      .filter(
        (period) =>
          foldWord(text.slice(position, position + period.length)) ===
          foldWord(period),
      )
      .sort((a, b) => b.length - a.length)[0];
    return match?.length ?? 0;
  }
  let length = 0;
  for (const char of text.slice(position)) {
    if (!isDigit(char)) {
      break;
    }
    length += char.length;
  }
  return length <= maxDigits(layout, index) ? length : -1;
}

/**
 * Each segment's text in the field's text, or `null` for text that is
 * not segments (free text: a shortcut, a pasted date in another form).
 * `""` is every segment empty.
 */
export function splitSegments(
  layout: DateLayout,
  text: string,
): readonly string[] | null {
  const texts = layout.segments.map(() => "");
  if (text === "") {
    return texts;
  }
  let position = 0;
  for (const part of layout.parts) {
    if (part.kind === "literal") {
      if (!text.startsWith(part.text, position)) {
        return null;
      }
      position += part.text.length;
      continue;
    }
    const length = segmentLength(layout, part.index, text, position);
    if (length < 0) {
      return null;
    }
    texts[part.index] = text.slice(position, position + length);
    position += length;
  }
  return position === text.length ? texts : null;
}

/** Where each segment's text sits in the field's text, as `[start, end)`; `null` for text that is not segments. */
export function segmentSpans(
  layout: DateLayout,
  text: string,
): readonly (readonly [number, number])[] | null {
  const texts = splitSegments(layout, text);
  if (texts === null) {
    return null;
  }
  const spans: (readonly [number, number])[] = [];
  let position = 0;
  for (const part of layout.parts) {
    if (part.kind === "literal") {
      position += text === "" ? 0 : part.text.length;
    } else {
      const length = texts[part.index]?.length ?? 0;
      spans[part.index] = [position, position + length];
      position += length;
    }
  }
  return spans;
}

/** A stretch of a layout's parts drawn together. */
export interface SegmentRun {
  /** Indexes into the layout's `parts`, in order. */
  readonly parts: readonly number[];
  /** Whether the renderer wraps it in `dir="ltr"`: a run of several number segments in a right-to-left field. */
  readonly leftToRight: boolean;
}

const RIGHT_TO_LEFT =
  /[\u{0590}-\u{08FF}\u{FB1D}-\u{FDFF}\u{FE70}-\u{FEFF}\u{200F}\u{061C}]/u;

/**
 * The layout's parts grouped into runs for a field written in
 * `direction`. A right-to-left field cannot simply reverse its segments:
 * `he-IL` and `fa-IR` write a date left to right even in right-to-left
 * text (digits and `.` or `/` form one number run under the Unicode bidi
 * rules), while `ar-EG` leads each `/` with a right-to-left mark, so its
 * date runs right to left. So consecutive number segments joined by
 * literals with no right-to-left character or mark form one run, read
 * left to right; a literal with one, or a right-to-left day period,
 * breaks it. Every other part is a run of its own. A left-to-right field
 * is one run.
 */
export function segmentRuns(
  layout: DateLayout,
  direction: "ltr" | "rtl",
): readonly SegmentRun[] {
  const all = layout.parts.map((_, index) => index);
  if (direction === "ltr") {
    return [{ parts: all, leftToRight: false }];
  }
  const joins = (index: number): boolean => {
    const part = layout.parts[index];
    if (part === undefined) {
      return false;
    }
    if (part.kind === "literal") {
      return !RIGHT_TO_LEFT.test(part.text);
    }
    return (
      layout.segments[part.index]?.type !== "dayPeriod" ||
      !layout.dayPeriods.some((period) => RIGHT_TO_LEFT.test(period))
    );
  };
  const isSegment = (index: number) => layout.parts[index]?.kind === "segment";
  const runs: SegmentRun[] = [];
  let index = 0;
  while (index < all.length) {
    if (!isSegment(index) || !joins(index)) {
      runs.push({ parts: [index], leftToRight: false });
      index += 1;
      continue;
    }
    // Extend over joining parts, ending on the last joining segment.
    let end = index;
    for (let next = index + 1; next < all.length && joins(next); next += 1) {
      if (isSegment(next)) {
        end = next;
      }
    }
    const parts = all.slice(index, end + 1);
    runs.push({
      parts,
      leftToRight: parts.filter(isSegment).length > 1,
    });
    index = end + 1;
  }
  return runs;
}

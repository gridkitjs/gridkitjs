import type { ChangeSource } from "../field/events";
import type { FormsMessages } from "../messages/formsMessages";
import { digitValue, isDigit } from "../number/digits";
import type { StepDirection, StepSize } from "../number/stepNumber";
import {
  joinSegments,
  maxDigits,
  segmentIndex,
  segmentValue,
  shownHour,
  splitSegments,
  writeSegment,
  type DateLayout,
  type SegmentType,
} from "./layout";
import { dateTimeFormat } from "./format";
import { cleanDateText, foldWord } from "./text";
import { daysInMonth } from "./values";

/**
 * Where typing in a segmented field stands:
 *
 * - `idle`: focus is elsewhere.
 * - `active`: a segment has focus and nothing is typed into it yet; a
 *   digit replaces what it holds. `advanced`: typing or a separator moved
 *   focus here, so a separator typed now does nothing (`3/14` and `314`
 *   both work).
 * - `typing`: digits typed into a segment that can take more.
 * - `composing`: an input method owns a segment's text until it ends.
 * - `text`: the free-text box shows, for a shortcut; `before` is the
 *   segments' text to go back to.
 */
export type SegmentEntry =
  | { readonly kind: "idle" }
  | {
      readonly kind: "active";
      readonly segment: number;
      readonly advanced: boolean;
    }
  | {
      readonly kind: "typing";
      readonly segment: number;
      readonly digits: string;
    }
  | { readonly kind: "composing"; readonly segment: number }
  | { readonly kind: "text"; readonly before: string };

/** What happened in a segmented field, as forms-dom reports it. */
export type SegmentAction =
  | { readonly type: "focus"; readonly segment: number }
  /** Characters typed into the active segment. */
  | { readonly type: "key"; readonly text: string }
  | { readonly type: "backspace" }
  | { readonly type: "delete" }
  /** ArrowUp and ArrowDown (`step`), PageUp and PageDown (`large`), Home and End (`edge`). */
  | {
      readonly type: "step";
      readonly direction: StepDirection;
      readonly size: StepSize;
    }
  | { readonly type: "move"; readonly to: "next" | "previous" }
  | { readonly type: "paste"; readonly text: string }
  | { readonly type: "compositionStart" }
  | { readonly type: "compositionEnd"; readonly text: string }
  /** The free-text box's text changed; `source` is `"typing"` unless given. */
  | {
      readonly type: "textEdit";
      readonly text: string;
      readonly source?: ChangeSource | undefined;
    }
  /** Enter: the active segment is finished before the field commits. */
  | { readonly type: "finish" }
  /** Focus left the field. */
  | { readonly type: "leave" }
  /** The field's text changed from outside: a controlled value, a revert, a clear, a commit. */
  | { readonly type: "outside"; readonly text: string };

export interface SegmentState {
  readonly entry: SegmentEntry;
  /** The field's text: the segments joined by the layout's literals, or the free text. */
  readonly text: string;
}

/** What the reducer needs to know about the field. */
export interface SegmentContext {
  readonly layout: DateLayout;
  /**
   * Where an empty segment steps from: today's year, month or day, 0 for
   * a time. An hour is given 0 to 23 and shown in the layout's cycle; the
   * day period 0 for the morning, 1 for the afternoon.
   */
  readonly reference: (segment: SegmentType) => number;
  /** The year a one- or two-digit year left in a segment means. */
  readonly pivotYear: (digits: number) => number;
  /** Whether letters and signs in a date segment open the free-text box. */
  readonly shortcuts: boolean;
  /** The field's text for a pasted or one-letter text that reads as a value, else `null`. */
  readonly readWhole: (text: string) => string | null;
  /** What ArrowUp and ArrowDown add to the minutes, snapping to it; 1 by default. */
  readonly minuteStep?: number | undefined;
  /**
   * Whether a step may leave the segments as `texts`: the renderer checks
   * them against `min` and `max`, so stepping never leaves the limits.
   * Every step is allowed without it.
   */
  readonly allows?: ((texts: readonly string[]) => boolean) | undefined;
}

/** What one action did. */
export interface SegmentStep {
  readonly state: SegmentState;
  /** What has focus afterwards: a segment, the free-text box, or nothing (idle). */
  readonly focus: number | "text" | null;
  /** What the change was, for the event; `null` when the text did not change. */
  readonly source: ChangeSource | null;
  /**
   * A one-letter free text applied at once (`t`): forms-dom reports it as
   * typed before the segments it gave, so the events name the shortcut.
   * Absent otherwise.
   */
  readonly applied?: string;
}

const IDLE: SegmentEntry = { kind: "idle" };

const DATE_TYPES: ReadonlySet<SegmentType> = new Set<SegmentType>([
  "year",
  "month",
  "day",
  "quarter",
  "period",
]);

/** How far PageUp and PageDown step each segment. */
const LARGE_STEPS: Readonly<Record<SegmentType, number>> = {
  year: 10,
  month: 3,
  day: 7,
  hour: 10,
  minute: 10,
  second: 10,
  dayPeriod: 1,
  quarter: 1,
  period: 3,
};

/** Separators typed between segments, beside the layout's own literals. */
const SEPARATORS = "/.-,:";
/** The signs that open a shortcut: plus, hyphen-minus and the minus sign. */
const SIGNS = "+-\u{2212}";

function focusOf(entry: SegmentEntry): number | "text" | null {
  switch (entry.kind) {
    case "idle":
      return null;
    case "text":
      return "text";
    default:
      return entry.segment;
  }
}

/** The segment typing is in, or `null`. */
function segmentOf(entry: SegmentEntry): number | null {
  return entry.kind === "active" ||
    entry.kind === "typing" ||
    entry.kind === "composing"
    ? entry.segment
    : null;
}

/** The last date segment in typing order, where a shortcut leaves focus. */
function lastDateSegment(layout: DateLayout): number {
  const last = layout.segments.findLastIndex((segment) =>
    DATE_TYPES.has(segment.type),
  );
  return Math.max(last, 0);
}

/** The field's state as it is worked on within one action. */
interface Draft {
  entry: SegmentEntry;
  texts: string[];
  /** The free text, while the entry is `text`. */
  free: string;
  /** A one-letter free text applied at once, if any. */
  applied: string | null;
}

function draftOf(state: SegmentState, layout: DateLayout): Draft {
  const texts =
    state.entry.kind === "text"
      ? splitSegments(layout, state.entry.before)
      : splitSegments(layout, state.text);
  return {
    entry: state.entry,
    texts: [...(texts ?? layout.segments.map(() => ""))],
    free: state.entry.kind === "text" ? state.text : "",
    applied: null,
  };
}

function textOf(draft: Draft, layout: DateLayout): string {
  return draft.entry.kind === "text"
    ? draft.free
    : joinSegments(layout, draft.texts);
}

function stepOf(
  before: SegmentState,
  draft: Draft,
  context: SegmentContext,
  source: ChangeSource,
): SegmentStep {
  const text = textOf(draft, context.layout);
  return {
    state:
      text === before.text && draft.entry === before.entry
        ? before
        : { entry: draft.entry, text },
    focus: focusOf(draft.entry),
    source: text === before.text ? null : source,
    ...(draft.applied === null ? {} : { applied: draft.applied }),
  };
}

/** `digits` (ASCII) written in the layout's digits, leading zeros kept. */
function localDigits(layout: DateLayout, digits: string): string {
  return digits.replace(
    /\d/g,
    (digit) => layout.digits[Number(digit)] ?? digit,
  );
}

/**
 * Pads segment `index` to its width, a one- or two-digit year pivoted;
 * an empty segment, a day period and a three-digit year stay as they are.
 */
function finish(draft: Draft, index: number, context: SegmentContext): void {
  const { layout } = context;
  const segment = layout.segments[index];
  const text = draft.texts[index] ?? "";
  const value = segmentValue(layout, index, text);
  if (segment === undefined || value === null || segment.type === "dayPeriod") {
    return;
  }
  if (segment.type === "year") {
    if (text.length <= 2) {
      draft.texts[index] = writeSegment(
        layout,
        index,
        context.pivotYear(value),
      );
    }
    return;
  }
  draft.texts[index] = writeSegment(layout, index, value);
}

/** The segment after `index` in typing order, or `index` itself at the end. */
function next(layout: DateLayout, index: number): number {
  return Math.min(index + 1, layout.segments.length - 1);
}

function isSeparator(layout: DateLayout, char: string): boolean {
  if (/\s/.test(char) || SEPARATORS.includes(char)) {
    return true;
  }
  return layout.parts.some(
    (part) =>
      part.kind === "literal" && !isDigit(char) && part.text.includes(char),
  );
}

/** Types digit `digit` (0 to 9) into the active segment. */
function typeDigit(draft: Draft, digit: number, context: SegmentContext): void {
  const { layout } = context;
  const index = segmentOf(draft.entry);
  const segment = index === null ? undefined : layout.segments[index];
  if (index === null || segment === undefined || segment.type === "dayPeriod") {
    return;
  }
  const most = maxDigits(layout, index);
  const fits = (digits: string) => {
    const value = Number(digits);
    return (
      value <= segment.max && (digits.length < most || value >= segment.min)
    );
  };
  const buffer = draft.entry.kind === "typing" ? draft.entry.digits : "";
  let digits = `${buffer}${String(digit)}`;
  if (!fits(digits)) {
    digits = String(digit);
    if (!fits(digits)) {
      return;
    }
  }
  const complete = digits.length === most || Number(digits) * 10 > segment.max;
  if (complete) {
    draft.texts[index] = writeSegment(layout, index, Number(digits));
    const after = next(layout, index);
    draft.entry = { kind: "active", segment: after, advanced: after !== index };
  } else {
    draft.texts[index] = localDigits(layout, digits);
    draft.entry = { kind: "typing", segment: index, digits };
  }
}

/** Sets the day period from a letter: the first letter of one of the locale's, or `a` and `p`. */
function typeDayPeriod(
  draft: Draft,
  char: string,
  context: SegmentContext,
): void {
  const { layout } = context;
  const index = segmentOf(draft.entry);
  if (index === null) {
    return;
  }
  const letter = foldWord(char);
  const english: readonly string[] = ["a", "p"];
  const matches = ([0, 1] as const).filter(
    (period) =>
      foldWord(layout.dayPeriods[period]).startsWith(letter) ||
      english[period] === letter,
  );
  const [only] = matches;
  if (only === undefined || matches.length > 1) {
    return;
  }
  draft.texts[index] = writeSegment(layout, index, only);
  const after = next(layout, index);
  draft.entry = { kind: "active", segment: after, advanced: after !== index };
}

/** Opens the free-text box with `char`, applying it at once when one letter reads as a value. */
function openText(draft: Draft, char: string, context: SegmentContext): void {
  const { layout } = context;
  draft.entry = { kind: "text", before: joinSegments(layout, draft.texts) };
  draft.free = char;
  applyOneLetter(draft, context);
}

/** A one-letter free text that reads (`t`, `s`, `e`, an app's own word) is applied and the segments return. */
function applyOneLetter(draft: Draft, context: SegmentContext): void {
  if (Array.from(draft.free).length !== 1) {
    return;
  }
  const whole = context.readWhole(draft.free);
  const texts = whole === null ? null : splitSegments(context.layout, whole);
  if (texts === null) {
    return;
  }
  draft.applied = draft.free;
  draft.texts = [...texts];
  draft.entry = {
    kind: "active",
    segment: lastDateSegment(context.layout),
    advanced: false,
  };
}

/** One character typed while a segment has focus. */
function typeChar(draft: Draft, char: string, context: SegmentContext): void {
  const { layout } = context;
  if (draft.entry.kind === "text") {
    draft.free += char;
    return;
  }
  const index = segmentOf(draft.entry);
  const segment = index === null ? undefined : layout.segments[index];
  if (index === null || segment === undefined) {
    return;
  }
  if (isDigit(char)) {
    typeDigit(draft, digitValue(char), context);
    return;
  }
  if (segment.type === "dayPeriod" && /\p{L}/u.test(char)) {
    typeDayPeriod(draft, char, context);
    return;
  }
  const filled = (draft.texts[index] ?? "") !== "";
  const advanced = draft.entry.kind === "active" && draft.entry.advanced;
  const opensText =
    context.shortcuts &&
    DATE_TYPES.has(segment.type) &&
    (/\p{L}/u.test(char) || SIGNS.includes(char));
  if (isSeparator(layout, char) && (!opensText || filled || advanced)) {
    if (advanced) {
      draft.entry = { kind: "active", segment: index, advanced: false };
    } else if (filled) {
      finish(draft, index, context);
      const after = next(layout, index);
      draft.entry = {
        kind: "active",
        segment: after,
        advanced: after !== index,
      };
    }
    return;
  }
  if (opensText) {
    openText(draft, char, context);
  }
}

function typeText(draft: Draft, text: string, context: SegmentContext): void {
  for (const char of text) {
    typeChar(draft, char, context);
  }
}

/** The days segment `day` steps within: its month's, once the month (and year) are set. */
function dayLimit(texts: readonly string[], layout: DateLayout): number {
  const value = (type: SegmentType) => {
    const index = segmentIndex(layout, type);
    return index < 0 ? null : segmentValue(layout, index, texts[index] ?? "");
  };
  const month = value("month");
  if (month === null || month < 1 || month > 12) {
    return 31;
  }
  // Without a year, February may have 29 days.
  return daysInMonth(value("year") ?? 2000, month);
}

/** Where a step takes segment `index` from `value`, wrapping within `low` to `high`. */
function stepped(
  type: SegmentType,
  value: number,
  direction: StepDirection,
  size: StepSize,
  [low, high]: readonly [number, number],
  minuteStep: number,
): number {
  if (size === "edge") {
    return direction === "up" ? high : low;
  }
  const count = high - low + 1;
  const wrap = (to: number) => low + ((((to - low) % count) + count) % count);
  const from = Math.min(value, high);
  if (type === "minute" && size === "step" && minuteStep > 1) {
    const snapped =
      direction === "up"
        ? Math.floor(from / minuteStep) * minuteStep + minuteStep
        : Math.ceil(from / minuteStep) * minuteStep - minuteStep;
    return wrap(snapped);
  }
  const amount = size === "large" ? LARGE_STEPS[type] : 1;
  return wrap(from + (direction === "up" ? amount : -amount));
}

/** The day clamped to its month's last day after the month or year changed: 31 January, month up, is 28 February. */
function clampDay(draft: Draft, layout: DateLayout): void {
  const day = segmentIndex(layout, "day");
  const value =
    day < 0 ? null : segmentValue(layout, day, draft.texts[day] ?? "");
  const limit = dayLimit(draft.texts, layout);
  if (value !== null && value > limit) {
    draft.texts[day] = writeSegment(layout, day, limit);
  }
}

/** ArrowUp, ArrowDown, PageUp, PageDown, Home and End on the active segment. */
function step(
  draft: Draft,
  direction: StepDirection,
  size: StepSize,
  context: SegmentContext,
): void {
  const { layout } = context;
  const index = segmentOf(draft.entry);
  const segment = index === null ? undefined : layout.segments[index];
  if (index === null || segment === undefined) {
    return;
  }
  const { type } = segment;
  const current = segmentValue(layout, index, draft.texts[index] ?? "");
  const range: readonly [number, number] = [
    segment.min,
    type === "day" ? dayLimit(draft.texts, layout) : segment.max,
  ];
  const candidates = (): number[] => {
    if (type === "dayPeriod") {
      if (size === "edge") {
        return [direction === "up" ? 1 : 0];
      }
      return [current === null ? context.reference(type) : 1 - current];
    }
    if (current === null && size !== "edge") {
      const reference = context.reference(type);
      return [
        type === "hour" ? shownHour(reference, layout.hourCycle) : reference,
      ];
    }
    if (size === "edge") {
      // Home and End go to the limit the field allows nearest the segment's own.
      const all = Array.from(
        { length: range[1] - range[0] + 1 },
        (_, offset) => range[0] + offset,
      );
      return direction === "up" ? all.reverse() : all;
    }
    return [
      stepped(
        type,
        current ?? range[0],
        direction,
        size,
        range,
        context.minuteStep ?? 1,
      ),
    ];
  };
  for (const value of candidates()) {
    const texts = [...draft.texts];
    texts[index] = writeSegment(layout, index, value);
    const trial: Draft = { ...draft, texts };
    if (type === "month" || type === "year") {
      clampDay(trial, layout);
    }
    if (context.allows === undefined || context.allows(trial.texts)) {
      draft.texts = trial.texts;
      break;
    }
  }
  draft.entry = { kind: "active", segment: index, advanced: false };
}

/** Moves from the active segment to `to`, finishing it. */
function moveTo(draft: Draft, to: number, context: SegmentContext): void {
  const index = segmentOf(draft.entry);
  if (index !== null && draft.entry.kind !== "composing") {
    finish(draft, index, context);
  }
  draft.entry = { kind: "active", segment: to, advanced: false };
}

/** Whether `text` is digits that fit segment `index` whole, as a paste typed into it. */
function fitsSegment(
  text: string,
  index: number,
  context: SegmentContext,
): boolean {
  const { layout } = context;
  const segment = layout.segments[index];
  const digits = cleanDateText(text);
  return (
    segment !== undefined &&
    segment.type !== "dayPeriod" &&
    /^\d+$/.test(digits) &&
    digits.length <= maxDigits(layout, index) &&
    Number(digits) <= segment.max
  );
}

/**
 * Every transition of a segmented field's typing, pure: forms-dom splits
 * the controller's text into segments before each action and reports
 * what comes back. Typing moves on once a segment is complete (a digit
 * that cannot start a longer number, or the segment's width reached); a
 * digit that would leave the segment's range starts it again (1 then 3 in
 * a month gives 03). Separators finish a segment; Backspace in an empty
 * one goes back. Steps wrap, a day within its month, and clamp the day
 * when the month or year changes; a step the field does not allow
 * (`allows`) is not taken. Leaving a segment pads it and pivots a short
 * year. In a date segment with shortcuts on, a letter or a sign opens the
 * free-text box; a one-letter text that reads is applied at once.
 */
export function segmentReducer(
  state: SegmentState,
  action: SegmentAction,
  context: SegmentContext,
): SegmentStep {
  const { layout } = context;
  const draft = draftOf(state, layout);
  const active = segmentOf(draft.entry);
  const unchanged: SegmentStep = {
    state,
    focus: focusOf(state.entry),
    source: null,
  };
  switch (action.type) {
    case "focus": {
      if (draft.entry.kind === "text" || draft.entry.kind === "composing") {
        return unchanged;
      }
      if (splitSegments(layout, state.text) === null) {
        // Free text left in the field, a shortcut that did not read, goes on in the free-text box.
        const entry: SegmentEntry = { kind: "text", before: "" };
        return {
          state: { entry, text: state.text },
          focus: "text",
          source: null,
        };
      }
      moveTo(draft, action.segment, context);
      return stepOf(state, draft, context, "typing");
    }
    case "key": {
      if (draft.entry.kind === "idle" || draft.entry.kind === "composing") {
        return unchanged;
      }
      typeText(draft, action.text, context);
      return stepOf(state, draft, context, "typing");
    }
    case "backspace": {
      if (active === null) {
        return unchanged;
      }
      const text = draft.texts[active] ?? "";
      if (text === "") {
        draft.entry = {
          kind: "active",
          segment: Math.max(active - 1, 0),
          advanced: false,
        };
        return stepOf(state, draft, context, "typing");
      }
      const isPeriod = layout.segments[active]?.type === "dayPeriod";
      const rest = isPeriod ? "" : Array.from(text).slice(0, -1).join("");
      draft.texts[active] = rest;
      draft.entry =
        rest === ""
          ? { kind: "active", segment: active, advanced: false }
          : { kind: "typing", segment: active, digits: cleanDateText(rest) };
      return stepOf(state, draft, context, "typing");
    }
    case "delete": {
      if (active === null) {
        return unchanged;
      }
      draft.texts[active] = "";
      draft.entry = { kind: "active", segment: active, advanced: false };
      return stepOf(state, draft, context, "typing");
    }
    case "step": {
      if (active === null || draft.entry.kind === "composing") {
        return unchanged;
      }
      step(draft, action.direction, action.size, context);
      return stepOf(state, draft, context, "step");
    }
    case "move": {
      if (active === null || draft.entry.kind === "composing") {
        return unchanged;
      }
      const to =
        action.to === "next" ? next(layout, active) : Math.max(active - 1, 0);
      moveTo(draft, to, context);
      return stepOf(state, draft, context, "typing");
    }
    case "paste": {
      const whole = context.readWhole(action.text);
      const texts = whole === null ? null : splitSegments(layout, whole);
      if (texts !== null) {
        draft.texts = [...texts];
        draft.entry = { kind: "active", segment: active ?? 0, advanced: false };
        return stepOf(state, draft, context, "paste");
      }
      if (active !== null && fitsSegment(action.text, active, context)) {
        draft.entry = { kind: "active", segment: active, advanced: false };
        typeText(draft, cleanDateText(action.text), context);
        return stepOf(state, draft, context, "paste");
      }
      return unchanged;
    }
    case "compositionStart": {
      if (active === null) {
        return unchanged;
      }
      draft.entry = { kind: "composing", segment: active };
      return stepOf(state, draft, context, "typing");
    }
    case "compositionEnd": {
      if (active === null) {
        return unchanged;
      }
      draft.entry = { kind: "active", segment: active, advanced: false };
      typeText(draft, action.text, context);
      return stepOf(state, draft, context, "typing");
    }
    case "textEdit": {
      if (draft.entry.kind !== "text") {
        return unchanged;
      }
      if (action.text === "") {
        draft.entry = { kind: "active", segment: 0, advanced: false };
        return stepOf(state, draft, context, "typing");
      }
      draft.free = action.text;
      applyOneLetter(draft, context);
      return stepOf(state, draft, context, action.source ?? "typing");
    }
    case "finish": {
      if (active === null || draft.entry.kind === "composing") {
        return unchanged;
      }
      moveTo(draft, active, context);
      return stepOf(state, draft, context, "typing");
    }
    case "leave": {
      if (active !== null && draft.entry.kind !== "composing") {
        finish(draft, active, context);
      }
      const text = textOf(draft, layout);
      return {
        state: { entry: IDLE, text },
        focus: null,
        source: text === state.text ? null : "typing",
      };
    }
    case "outside": {
      const texts = splitSegments(layout, action.text);
      let entry = state.entry;
      if (texts === null && entry.kind !== "idle" && entry.kind !== "text") {
        entry = { kind: "text", before: "" };
      } else if (entry.kind === "typing") {
        entry = { kind: "active", segment: entry.segment, advanced: false };
      } else if (entry.kind === "text" && texts !== null) {
        entry = {
          kind: "active",
          segment: lastDateSegment(layout),
          advanced: false,
        };
      }
      return {
        state: { entry, text: action.text },
        focus: focusOf(entry),
        source: null,
      };
    }
  }
}

/** A state in which no segment has focus, showing `text`. */
export function idleSegments(text: string): SegmentState {
  return { entry: IDLE, text };
}

/** What a segment's spinbutton tells assistive technology. */
export interface SegmentAria {
  /** The number it holds; `null` while empty. A day period is 0 or 1. */
  readonly valueNow: number | null;
  readonly valueMin: number;
  /** The segment's highest value; a day's follows its month once the month is set. */
  readonly valueMax: number;
  /** The month's name, the day period's text, the digits; `messages.segmentEmpty` while empty. */
  readonly valueText: string;
}

/**
 * The value, range and value text of segment `index` among the field's
 * segment `texts`, for its `aria-valuenow`, `aria-valuemin`,
 * `aria-valuemax` and `aria-valuetext`: a month reads as its name in
 * `locale` ("March"), a day period as its text, anything else as its
 * digits, and an empty segment as "Empty".
 */
export function segmentAria(
  layout: DateLayout,
  index: number,
  texts: readonly string[],
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): SegmentAria {
  const segment = layout.segments[index];
  const text = texts[index] ?? "";
  const valueNow = segmentValue(layout, index, text);
  const valueMin = segment?.min ?? 0;
  const valueMax =
    segment?.type === "day" ? dayLimit(texts, layout) : (segment?.max ?? 0);
  if (valueNow === null) {
    return { valueNow, valueMin, valueMax, valueText: messages.segmentEmpty };
  }
  const valueText =
    segment?.type === "month" && valueNow >= 1 && valueNow <= 12
      ? dateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
          Date.UTC(2026, valueNow - 1, 1),
        )
      : text;
  return { valueNow, valueMin, valueMax, valueText };
}

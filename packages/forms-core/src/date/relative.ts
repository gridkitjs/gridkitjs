import type { FormsMessages } from "../messages/formsMessages";
import type { Range, RelativeRange } from "../range/range";
import {
  addDays,
  addMonths,
  dateParts,
  startOfMonth,
  type PlainDate,
  type Weekday,
} from "./values";
import { startOfWeek } from "./week";

/** A unit of the calendar a rule counts in. */
export type CalendarUnit = "day" | "week" | "month" | "quarter" | "year";

/**
 * A date range kept as a rule, resolved against today in a zone whenever
 * it is shown or read. Plain data: it serializes as JSON, so a saved
 * filter still means "the last 7 days" next month.
 */
export type RelativeDateRule =
  | {
      /** The unit `offset` units from the one today is in: this month (0), last month (-1). */
      readonly kind: "period";
      readonly unit: CalendarUnit;
      readonly offset: number;
      /** Quarters and years counted from the fiscal year's start. */
      readonly fiscal?: boolean | undefined;
    }
  | {
      /** The `count` units up to today (`includeToday`) or up to yesterday; "next" looks ahead from tomorrow, or from today. */
      readonly kind: "last" | "next";
      readonly unit: "day" | "week" | "month" | "year";
      readonly count: number;
      readonly includeToday: boolean;
    }
  | {
      /** From the start of the unit today is in, through today. */
      readonly kind: "toDate";
      readonly unit: "week" | "month" | "quarter" | "year";
      readonly fiscal?: boolean | undefined;
    };

/** What a rule is resolved against. */
export interface DateRuleContext {
  /** Today in the input's zone. */
  readonly today: () => PlainDate;
  readonly firstDayOfWeek: Weekday;
  /** The month the fiscal year starts in, 1 to 12. */
  readonly fiscalYearStart: number;
}

/** `date` moved `count` units on (back when negative); months clamp to the month's length. */
function addUnits(
  date: PlainDate,
  unit: CalendarUnit,
  count: number,
): PlainDate {
  switch (unit) {
    case "day":
      return addDays(date, count);
    case "week":
      return addDays(date, count * 7);
    case "month":
      return addMonths(date, count);
    case "quarter":
      return addMonths(date, count * 3);
    case "year":
      return addMonths(date, count * 12);
  }
}

/** The first day of the `unit` `date` is in; quarters and years from the fiscal start when `fiscal`. */
function startOfUnit(
  date: PlainDate,
  unit: CalendarUnit,
  context: DateRuleContext,
  fiscal: boolean,
): PlainDate {
  if (unit === "day") {
    return date;
  }
  if (unit === "week") {
    return startOfWeek(date, context.firstDayOfWeek);
  }
  const month = startOfMonth(date);
  const first = fiscal ? context.fiscalYearStart : 1;
  const intoYear = (dateParts(date).month - first + 12) % 12;
  switch (unit) {
    case "month":
      return month;
    case "quarter":
      return addMonths(month, -(intoYear % 3));
    case "year":
      return addMonths(month, -intoYear);
  }
}

/**
 * The days a rule stands for at `context.today()`, half-open:
 *
 * - `period`: the unit `offset` units from the one today is in (a week by
 *   `firstDayOfWeek`; a quarter or year from `fiscalYearStart` when
 *   `fiscal`).
 * - `last`: the `count` units up to tomorrow with `includeToday`, else up
 *   to today; `next`: the `count` units from tomorrow, or from today with
 *   `includeToday`. Months clamp to the month's length.
 * - `toDate`: from the start of the unit today is in through today.
 */
export function resolveDateRule(
  rule: RelativeDateRule,
  context: DateRuleContext,
): Range<PlainDate> {
  const today = context.today();
  const tomorrow = addDays(today, 1);
  switch (rule.kind) {
    case "period": {
      const start = addUnits(
        startOfUnit(today, rule.unit, context, rule.fiscal === true),
        rule.unit,
        rule.offset,
      );
      return { start, end: addUnits(start, rule.unit, 1) };
    }
    case "last": {
      const end = rule.includeToday ? tomorrow : today;
      return { start: addUnits(end, rule.unit, -rule.count), end };
    }
    case "next": {
      const start = rule.includeToday ? today : tomorrow;
      return { start, end: addUnits(start, rule.unit, rule.count) };
    }
    case "toDate":
      return {
        start: startOfUnit(today, rule.unit, context, rule.fiscal === true),
        end: tomorrow,
      };
  }
}

/** Whether two rules stand for the same days, compared by value; `fiscal` absent is false. */
export function sameRule(a: RelativeDateRule, b: RelativeDateRule): boolean {
  switch (a.kind) {
    case "period":
      return (
        b.kind === "period" &&
        a.unit === b.unit &&
        a.offset === b.offset &&
        (a.fiscal === true) === (b.fiscal === true)
      );
    case "last":
    case "next":
      return (
        b.kind === a.kind &&
        a.unit === b.unit &&
        a.count === b.count &&
        a.includeToday === b.includeToday
      );
    case "toDate":
      return (
        b.kind === "toDate" &&
        a.unit === b.unit &&
        (a.fiscal === true) === (b.fiscal === true)
      );
  }
}

const UNITS: readonly string[] = ["day", "week", "month", "quarter", "year"];

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

/**
 * Whether `value` is a rule, as read back from JSON: the right kind, a
 * unit that kind takes, whole numbers, `count` not negative. For checking
 * a stored filter before using it.
 */
export function isRelativeDateRule(value: unknown): value is RelativeDateRule {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const rule = value as Record<string, unknown>;
  const fiscal = rule.fiscal === undefined || typeof rule.fiscal === "boolean";
  const unit = typeof rule.unit === "string" ? rule.unit : "";
  switch (rule.kind) {
    case "period":
      return UNITS.includes(unit) && isInteger(rule.offset) && fiscal;
    case "last":
    case "next":
      return (
        unit !== "quarter" &&
        UNITS.includes(unit) &&
        isInteger(rule.count) &&
        rule.count >= 0 &&
        typeof rule.includeToday === "boolean"
      );
    case "toDate":
      return unit !== "day" && UNITS.includes(unit) && fiscal;
    default:
      return false;
  }
}

/** A preset: a rule (kept as the rule) or fixed ends; a rule's label comes from the messages when absent. */
export interface DatePreset<V> {
  readonly id: string;
  readonly label?: string | undefined;
  readonly value: V;
}

/** A preset that stores `rule` as the value, named by `label` or `messages.relativeRangeLabel`. */
export function relativePreset(
  id: string,
  rule: RelativeDateRule,
  label?: string,
): DatePreset<RelativeRange<RelativeDateRule>> {
  return {
    id,
    ...(label === undefined ? {} : { label }),
    value: { kind: "relative", rule },
  };
}

/**
 * The presets most date range inputs want, each a rule: today, yesterday,
 * this week, the last 7 days (today included), this month, last month,
 * this quarter and year to date. A range input shows none unless it is
 * given a list.
 */
export const commonDatePresets: readonly DatePreset<
  RelativeRange<RelativeDateRule>
>[] = [
  relativePreset("today", { kind: "period", unit: "day", offset: 0 }),
  relativePreset("yesterday", { kind: "period", unit: "day", offset: -1 }),
  relativePreset("thisWeek", { kind: "period", unit: "week", offset: 0 }),
  relativePreset("last7Days", {
    kind: "last",
    unit: "day",
    count: 7,
    includeToday: true,
  }),
  relativePreset("thisMonth", { kind: "period", unit: "month", offset: 0 }),
  relativePreset("lastMonth", { kind: "period", unit: "month", offset: -1 }),
  relativePreset("thisQuarter", { kind: "period", unit: "quarter", offset: 0 }),
  relativePreset("yearToDate", { kind: "toDate", unit: "year" }),
];

/** What a preset is called: its own label, a rule's from the messages, else its id. */
export function datePresetLabel<V>(
  preset: DatePreset<V>,
  messages: FormsMessages,
): string {
  if (preset.label !== undefined) {
    return preset.label;
  }
  const { value } = preset;
  return typeof value === "object" &&
    value !== null &&
    "rule" in value &&
    isRelativeDateRule(value.rule)
    ? messages.relativeRangeLabel(value.rule)
    : preset.id;
}

import {
  addDays,
  dateParts,
  dayOfWeek,
  daysBetween,
  plainDate,
  type PlainDate,
  type Weekday,
} from "./values";

/** The day a week starts on in a locale, and its weekend days. */
export interface WeekInfo {
  readonly firstDay: Weekday;
  readonly weekend: readonly Weekday[];
}

/**
 * How weeks are numbered: `"iso"`, weeks from Monday with week 1 holding
 * the year's first Thursday (ISO 8601); `"simple"`, weeks from the first
 * day of week with week 1 holding 1 January (US practice).
 */
export type WeekNumbering = "iso" | "simple";

/** A week of a year: `{ year: 2026, week: 11 }` is 2026-W11. */
export interface WeekOfYear {
  readonly year: number;
  readonly week: number;
}

/** What weekInfo reads from an `Intl.Locale`: the method, the getter some engines shipped before it, or the region. */
export interface WeekInfoSource {
  readonly getWeekInfo?: (() => Partial<WeekInfo>) | undefined;
  readonly weekInfo?: Partial<WeekInfo> | undefined;
  readonly maximize: () => { readonly region?: string | undefined };
}

// CLDR's first day of week by region, for an engine without week info.
const SUNDAY_FIRST = new Set(
  "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW".split(
    " ",
  ),
);
const SATURDAY_FIRST = new Set(
  "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" "),
);
// CLDR's weekends that are not Saturday and Sunday.
const FRIDAY_SATURDAY = new Set(
  "AE BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE".split(" "),
);
const OTHER_WEEKENDS: Readonly<Record<string, readonly Weekday[]>> = {
  AF: [4, 5],
  IR: [5],
  IN: [7],
  UG: [7],
};

function isWeekday(day: unknown): day is Weekday {
  return (
    typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 7
  );
}

/** Week info from the region alone, CLDR's data for an engine that has none. */
function regionWeekInfo(region: string | undefined): WeekInfo {
  const code = region ?? "";
  const firstDay: Weekday = SUNDAY_FIRST.has(code)
    ? 7
    : SATURDAY_FIRST.has(code)
      ? 6
      : 1;
  const weekend: readonly Weekday[] =
    OTHER_WEEKENDS[code] ?? (FRIDAY_SATURDAY.has(code) ? [5, 6] : [6, 7]);
  return { firstDay, weekend };
}

/**
 * Week info from `source`: `getWeekInfo()`, else the `weekInfo` getter,
 * else the table by region (`maximize().region`).
 */
export function weekInfoOf(source: WeekInfoSource): WeekInfo {
  const info = source.getWeekInfo?.() ?? source.weekInfo;
  if (info !== undefined && isWeekday(info.firstDay)) {
    const weekend = (info.weekend ?? []).filter(isWeekday);
    return { firstDay: info.firstDay, weekend };
  }
  return regionWeekInfo(source.maximize().region);
}

/** Week info already read, by locale. */
const weekInfos = new Map<string, WeekInfo>();

/**
 * The first day of week and the weekend in `locale`: Sunday in `en-US`,
 * Monday in `de-DE`, Saturday in `ar-EG`. Read from
 * `Intl.Locale#getWeekInfo`, else the getter some engines shipped before
 * it, else CLDR's table by region. A field's `firstDayOfWeek` overrides
 * it.
 */
export function weekInfo(locale: Intl.LocalesArgument): WeekInfo {
  const tag = new Intl.DateTimeFormat(locale).resolvedOptions().locale;
  let info = weekInfos.get(tag);
  if (info === undefined) {
    info = weekInfoOf(new Intl.Locale(tag));
    weekInfos.set(tag, info);
  }
  return info;
}

/**
 * The numbering a field uses unless told: `"iso"` when weeks start on
 * Monday, `"simple"` otherwise. `Intl` no longer reports a locale's
 * minimal days in the first week, so the numbering cannot come from it.
 */
export function defaultWeekNumbering(firstDay: Weekday): WeekNumbering {
  return firstDay === 1 ? "iso" : "simple";
}

/** The first day of the week `date` falls in, weeks starting on `firstDay`. */
export function startOfWeek(date: PlainDate, firstDay: Weekday): PlainDate {
  return addDays(date, -((dayOfWeek(date) - firstDay + 7) % 7));
}

/**
 * The week `date` falls in. ISO: weeks from Monday, the week belonging to
 * the year of its Thursday (`firstDay` is ignored). Simple: weeks from
 * `firstDay`, the week belonging to the year of its last day, week 1
 * holding 1 January. Days in the first or last week of the years 1 and
 * 9999 may have no week to count from and throw a `RangeError`.
 */
export function weekOf(
  date: PlainDate,
  numbering: WeekNumbering,
  firstDay: Weekday,
): WeekOfYear {
  if (numbering === "iso") {
    const thursday = addDays(date, 4 - dayOfWeek(date));
    const { year } = dateParts(thursday);
    const week =
      Math.floor(daysBetween(plainDate(year, 1, 1), thursday) / 7) + 1;
    return { year, week };
  }
  const start = startOfWeek(date, firstDay);
  const { year } = dateParts(addDays(start, 6));
  const first = startOfWeek(plainDate(year, 1, 1), firstDay);
  return { year, week: daysBetween(first, start) / 7 + 1 };
}

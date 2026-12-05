import { cleanDateText } from "./text";
import {
  addDays,
  addMonths,
  addYears,
  endOfMonth,
  startOfMonth,
  type PlainDate,
} from "./values";

// shortcut := "t" | anchor | offset [anchor]
// offset   := sign digits [unit]        sign: +, - or U+2212; unit: d (default) w m y
// anchor   := "s" | "e"                  start or end of the month
const SHORTCUT = /^(?:(t)|([se])|([+\-\u{2212}])(\d+)([dwmy])?([se])?)$/iu;

/** `date` moved `count` units (`d`, `w`, `m` or `y`) on, back when `count` is negative. */
function offset(date: PlainDate, count: number, unit: string): PlainDate {
  switch (unit) {
    case "w":
      return addDays(date, count * 7);
    case "m":
      return addMonths(date, count);
    case "y":
      return addYears(date, count);
    default:
      return addDays(date, count);
  }
}

function anchored(date: PlainDate, anchor: string | undefined): PlainDate {
  if (anchor === undefined) {
    return date;
  }
  return anchor === "s" ? startOfMonth(date) : endOfMonth(date);
}

/**
 * The day a typed shortcut names, always counted from `today`, never from
 * the field's value: `t` today; `+3` or `+3d` three days on, `-1w` a week
 * back, `+2m` and `-1y` months and years (clamped to the month's length);
 * `s` and `e` the start and end of this month; an offset then an anchor,
 * `+1ms` the start of next month, `-1me` the end of last. Case-insensitive,
 * digits in any script. `null` for anything else, or a day past the years
 * 1 to 9999.
 */
export function readDateShortcut(
  text: string,
  today: PlainDate,
): PlainDate | null {
  const match = SHORTCUT.exec(cleanDateText(text).toLowerCase());
  if (match === null) {
    return null;
  }
  const [, todayKey, anchor, sign, digits, unit = "d", offsetAnchor] = match;
  if (todayKey !== undefined) {
    return today;
  }
  if (anchor !== undefined) {
    return anchored(today, anchor);
  }
  const count = Number(digits) * (sign === "+" ? 1 : -1);
  try {
    return anchored(offset(today, count, unit), offsetAnchor);
  } catch {
    return null;
  }
}

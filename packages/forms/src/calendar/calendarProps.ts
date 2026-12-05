import type { Weekday, WeekNumbering } from "@gridkitjs/forms-core";
import type { DayLimits } from "../date/segmentedProps";
import type { InputBaseProps } from "../text/textInputProps";

/** How a calendar lays out its weeks. */
export interface CalendarSettings {
  /** The day weeks start on, 1 for Monday to 7 for Sunday; the locale's by default. */
  readonly firstDayOfWeek?: Weekday | undefined;
  /** Shows each week's number before its days. */
  readonly weekNumbers?: boolean | undefined;
  /** `"iso"` where weeks start on Monday, `"simple"` otherwise, by default. */
  readonly weekNumbering?: WeekNumbering | undefined;
}

/** The days a calendar lets a user choose, and where its "today" is. */
export type CalendarLimitProps = Omit<DayLimits, "shortcuts">;

/**
 * The shared input props a calendar takes: nothing is typed into it, so
 * it has no `onInput`, and it draws no `Field` of its own, so it has no
 * `label` or `description`; its months' titles name it.
 */
export type CalendarBaseProps<V, D extends object> = Omit<
  InputBaseProps<V, HTMLInputElement, D>,
  | "onInput"
  | "label"
  | "description"
  | "autoFocus"
  | "loading"
  | "ref"
  | "density"
>;

import { useState, type MouseEvent } from "react";
import {
  Calendar,
  RangeCalendar,
  type CalendarMonth,
  type DateRange,
  type FieldMode,
  type PlainDate,
  type RangeBounds,
  type Weekday,
  type WeekNumbering,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface CalendarHarnessProps {
  /** `RangeCalendar` in place of `Calendar`. */
  readonly range?: boolean;
  readonly locale?: string;
  readonly defaultValue?: string | DateRange | null;
  /** Controls the calendar's `month`; "Show June" moves it. */
  readonly controlledMonth?: CalendarMonth;
  readonly defaultMonth?: CalendarMonth;
  readonly min?: string;
  readonly max?: string;
  /** Days of the month `isDateDisabled` marks. */
  readonly disabledDays?: readonly number[];
  readonly firstDayOfWeek?: Weekday;
  readonly weekNumbers?: boolean;
  readonly weekNumbering?: WeekNumbering;
  readonly visibleMonths?: 1 | 2 | 3;
  readonly bounds?: RangeBounds;
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly dir?: "ltr" | "rtl";
  /** The width of the box around the calendar, in rem. */
  readonly width?: number;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A `Calendar` (or `RangeCalendar`) labelled "Due" in a `<form>`, with a
 * "Before" and an "After" field around it. Every handler call is logged
 * in order in the "Events" list, `onMonthChange` as "onMonthChange" with
 * the month as its value; "Clear events" empties it without taking focus,
 * and a submit writes the form's `FormData` to "submitted".
 */
export default function CalendarHarness({
  range = false,
  defaultValue,
  controlledMonth,
  disabledDays,
  min,
  max,
  dir,
  width,
  visibleMonths,
  bounds,
  ...props
}: CalendarHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const [month, setMonth] = useState(controlledMonth);
  const isDateDisabled =
    disabledDays === undefined
      ? undefined
      : (date: PlainDate) => disabledDays.includes(Number(date.slice(8, 10)));
  const handlers = {
    onFocus: record("onFocus"),
    onBeforeChange: record("onBeforeChange"),
    onChange: record("onChange"),
    onValidate: record("onValidate"),
    onBeforeCommit: record("onBeforeCommit"),
    onCommit: record("onCommit"),
    onBlur: record("onBlur"),
  };
  // The harness hands the calendars their ISO strings as they come from a spec.
  const shared = {
    ...props,
    ...handlers,
    "aria-label": "Due",
    min: min as PlainDate | undefined,
    max: max as PlainDate | undefined,
    isDateDisabled,
  };

  return (
    <div dir={dir}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        <label>
          Before <input />
        </label>
        <div
          style={
            width === undefined ? undefined : { width: `${String(width)}rem` }
          }
        >
          {range ? (
            <RangeCalendar
              {...shared}
              defaultValue={defaultValue as DateRange | null | undefined}
              visibleMonths={visibleMonths}
              bounds={bounds}
            />
          ) : (
            <Calendar
              {...shared}
              defaultValue={defaultValue as PlainDate | null | undefined}
              month={month}
              onMonthChange={(next) => {
                record("onMonthChange")({
                  value: next,
                  text: next,
                  nativeEvent: null,
                } satisfies AnyFieldEvent);
                if (month !== undefined) {
                  setMonth(next);
                }
              }}
            />
          )}
        </div>
        <label>
          After <input />
        </label>
        <button type="submit">Submit</button>
      </form>
      {controlledMonth !== undefined && (
        <button
          type="button"
          onClick={() => {
            setMonth("2026-06");
          }}
        >
          Show June
        </button>
      )}
      <p data-testid="submitted">{submitted}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}

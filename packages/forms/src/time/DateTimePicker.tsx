import {
  clampCalendarDate,
  clampTime,
  dayTimeLimits,
  isCalendarDayDisabled,
  plainDateTime,
  setTimeColumn,
  snapTime,
  splitDateTime,
  timeColumns,
  type DateLayout,
  type FormsMessages,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
  type PopupCloseReason,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { CalendarSettings } from "../calendar/calendarProps";
import { PopupCalendar } from "../calendar/PopupCalendar";
import { focusTimeColumns, TimeColumns } from "./TimeColumns";

/** What a date-time input's popup reads, in wall-clock terms whatever the input holds. */
export interface DateTimePickerProps extends CalendarSettings {
  /** The popup's `id`, the prefix of its own ids. */
  readonly id: string;
  readonly value: PlainDateTime | null;
  readonly layout: DateLayout;
  readonly minuteStep?: number | undefined;
  readonly min: PlainDateTime | null;
  readonly max: PlainDateTime | null;
  readonly isDateDisabled?: ((date: PlainDate) => boolean) | undefined;
  /** The zone "today" is in, for the calendar. */
  readonly timeZone: string | undefined;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** Today, and the wall clock now, read when asked for. */
  readonly today: () => PlainDate;
  readonly now: () => PlainDateTime;
  /** The time a day chosen with no value yet gets: the time typed, else `defaultTime`. */
  readonly keptTime: () => PlainTime;
  readonly onPick: (value: PlainDateTime, nativeEvent: Event) => void;
  readonly close: (reason: PopupCloseReason) => void;
  readonly setEscapeHandler: (handler: (() => boolean) | null) => void;
}

/**
 * What a date-time input's popup shows: the calendar, with forms-core's
 * time columns beside it, and "Now" and "Done" buttons. A day chosen by a
 * click, Space or Enter keeps the time (the one typed, else `defaultTime`,
 * while the field is empty) and leaves the popup open for the time, Enter
 * moving focus on to the first column; a choice in a column sets that part
 * of the time at once. Enter in a column closes it after its choice, as
 * "Done" does; "Now" picks the time it is now and closes it. Times outside
 * `min` and `max` on the day shown are disabled, and a day chosen brings
 * its time within them.
 */
export function DateTimePicker({
  id,
  value,
  layout,
  minuteStep,
  min,
  max,
  isDateDisabled,
  timeZone,
  firstDayOfWeek,
  weekNumbers,
  weekNumbering,
  locale,
  strings,
  today,
  now,
  keptTime,
  onPick,
  close,
  setEscapeHandler,
}: DateTimePickerProps) {
  const chosen = value === null ? null : splitDateTime(value);
  const dayLimits = {
    min: min === null ? undefined : splitDateTime(min).date,
    max: max === null ? undefined : splitDateTime(max).date,
    isDateDisabled,
  };
  // The day the columns set a time on: the value's, else today within the limits.
  const day = chosen?.date ?? clampCalendarDate(today(), dayLimits);
  const columnOptions = (on: PlainDate) => ({
    layout,
    minuteStep,
    ...dayTimeLimits(on, min, max),
  });
  const nowDay = splitDateTime(now()).date;
  const rootRef = useRef<HTMLDivElement>(null);
  // Counts the days Enter chose, so each moves focus once the columns show its time.
  const [enteredDays, setEnteredDays] = useState(0);
  useLayoutEffect(() => {
    if (enteredDays > 0 && rootRef.current !== null) {
      focusTimeColumns(rootRef.current);
    }
  }, [enteredDays]);

  return (
    <>
      <div ref={rootRef} className="gridkit-forms-date-time-picker">
        <PopupCalendar
          id={id}
          selected={chosen?.date ?? null}
          min={dayLimits.min}
          max={dayLimits.max}
          isDateDisabled={isDateDisabled}
          timeZone={timeZone}
          firstDayOfWeek={firstDayOfWeek}
          weekNumbers={weekNumbers}
          weekNumbering={weekNumbering}
          locale={locale}
          strings={strings}
          onChoose={(date, nativeEvent) => {
            const time = clampTime(
              chosen?.time ?? keptTime(),
              dayTimeLimits(date, min, max),
            );
            onPick(plainDateTime(date, time), nativeEvent);
            if (
              nativeEvent instanceof KeyboardEvent &&
              nativeEvent.key === "Enter"
            ) {
              setEnteredDays((count) => count + 1);
            }
          }}
          setEscapeHandler={setEscapeHandler}
        />
        <TimeColumns
          id={id}
          columns={timeColumns(chosen?.time ?? null, columnOptions(day))}
          onSet={(type, part, nativeEvent) => {
            const time = setTimeColumn(
              chosen?.time ?? keptTime(),
              type,
              part,
              columnOptions(day),
            );
            onPick(plainDateTime(day, time), nativeEvent);
          }}
          onDone={() => {
            close("picker");
          }}
        />
      </div>
      <div className="gridkit-forms-picker-footer">
        <button
          type="button"
          className="gridkit-forms-picker-action"
          disabled={isCalendarDayDisabled(nowDay, dayLimits)}
          onClick={(event) => {
            const { date, time } = splitDateTime(now());
            onPick(
              plainDateTime(date, snapTime(time, columnOptions(date))),
              event.nativeEvent,
            );
            close("picker");
          }}
        >
          {strings.pickerNow}
        </button>
        <button
          type="button"
          className="gridkit-forms-picker-action is-done"
          onClick={() => {
            close("picker");
          }}
        >
          {strings.pickerDone}
        </button>
      </div>
    </>
  );
}

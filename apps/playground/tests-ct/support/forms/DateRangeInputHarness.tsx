import { useState, type MouseEvent } from "react";
import {
  DateRangeInput,
  DateTimeRangeInput,
  Field,
  TimeRangeInput,
  type DateRangeDetails,
  type DateRangeValue,
  type DateTimeRangeDetails,
  type DateTimeRangeValue,
  type DurationLike,
  type FieldBeforeChangeEvent,
  type FieldMode,
  type PlainDate,
  type PlainDateTime,
  type PopupOpenChange,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface DateRangeInputHarnessProps {
  /** Which input: `DateRangeInput` (default), `DateTimeRangeInput` local or instant, or `TimeRangeInput`. */
  readonly input?: "date" | "dateTime" | "instant" | "time";
  /** A time range's: an end before its start is the next day. */
  readonly overnight?: boolean;
  readonly hourCycle?: "h12" | "h23";
  readonly minuteStep?: number;
  /** Draws the input bare, with its own `label`, not in a `Field`. */
  readonly bare?: boolean;
  readonly locale?: string;
  /** The value: fixed ends as ISO strings, or a rule. */
  readonly defaultValue?: object | null;
  readonly min?: string;
  readonly max?: string;
  /** Days of the month `isDateDisabled` marks. */
  readonly disabledDays?: readonly number[];
  readonly timeZone?: string;
  readonly bounds?: "[)" | "[]";
  readonly reversed?: "swap" | "error";
  readonly allowEmpty?: boolean;
  readonly minSpan?: DurationLike;
  readonly maxSpan?: DurationLike;
  readonly showSpan?: boolean;
  readonly defaultTimes?: { readonly start: string; readonly end: string };
  readonly clearable?: boolean;
  readonly required?: boolean;
  readonly message?: string;
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly dir?: "ltr" | "rtl";
  /** The picker button and popup; on unless `false`. */
  readonly picker?: boolean;
  /**
   * `onBeforeChange` stores a date-time range's end at 23:59 of the day
   * before when it falls at midnight, as an app keeping inclusive ends
   * would.
   */
  readonly inclusiveEnd?: boolean;
  /** Ranges to choose whole: rules or fixed ends, as plain data. */
  readonly presets?: readonly object[];
  /** A date range's `onBeforeChange` turns a rule into the days it stands for. */
  readonly fixRules?: boolean;
  /** The width of the box the input sits in, in pixels. */
  readonly width?: number;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/** The last minute of the day before a wall clock at midnight; other wall clocks as they are. */
function inclusiveEndOf(end: PlainDateTime): PlainDateTime {
  if (!end.endsWith("T00:00")) {
    return end;
  }
  const day = new Date(`${end.slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return `${day.toISOString().slice(0, 10) as PlainDate}T23:59`;
}

/**
 * A date, date-time or time range input in a `Field` labelled "Trip" (or drawn
 * bare), inside a `<form>`, with a "Before" field above it and a "Next"
 * field after it. Every handler call is logged in order in the "Events"
 * list with the range's details; "Clear events" empties it without
 * taking focus, a submit writes the form's `FormData` to "submitted", and
 * each `onOpenChange` call is written to "open changes" as `open:reason`.
 */
export default function DateRangeInputHarness({
  input = "date",
  bare = false,
  disabledDays,
  dir,
  mode,
  readOnly,
  disabled,
  min,
  max,
  defaultValue,
  defaultTimes,
  timeZone,
  inclusiveEnd = false,
  overnight,
  hourCycle,
  minuteStep,
  presets,
  fixRules = false,
  width,
  ...props
}: DateRangeInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const [openChanges, setOpenChanges] = useState<readonly string[]>([]);
  const onOpenChange = (change: PopupOpenChange) => {
    setOpenChanges((list) => [
      ...list,
      `${String(change.open)}:${change.reason}`,
    ]);
  };
  const shared = {
    ...props,
    ...(bare ? { label: "Trip", mode, readOnly, disabled } : {}),
    onFocus: record("onFocus"),
    onBeforeInput: record("onBeforeInput"),
    onInput: record("onInput"),
    onBeforeChange: record("onBeforeChange"),
    onChange: record("onChange"),
    onValidate: record("onValidate"),
    onBeforeCommit: record("onBeforeCommit"),
    onCommit: record("onCommit"),
    onBlur: record("onBlur"),
    onClear: (event: Omit<AnyFieldEvent, "value" | "text">) => {
      record("onClear")({ ...event, value: null, text: "" });
    },
    onOpenChange,
    presets: presets as never,
  };
  const isDateDisabled =
    disabledDays === undefined
      ? undefined
      : (date: PlainDate) => disabledDays.includes(Number(date.slice(8, 10)));
  const onInclusiveEnd = (
    event: FieldBeforeChangeEvent<DateTimeRangeValue, DateTimeRangeDetails>,
  ) => {
    record("onBeforeChange")(event);
    const { value } = event;
    if (value !== null && "end" in value && value.end !== null) {
      event.setValue({ start: value.start, end: inclusiveEndOf(value.end) });
    }
  };
  const onFixRule = (
    event: FieldBeforeChangeEvent<DateRangeValue, DateRangeDetails>,
  ) => {
    record("onBeforeChange")(event);
    if (event.rule !== null && event.resolved !== null) {
      event.setValue(event.resolved);
    }
  };
  // The harness hands every input its ISO strings as they come from a spec.
  const element = (() => {
    switch (input) {
      case "time":
        return (
          <TimeRangeInput
            {...shared}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            overnight={overnight}
            hourCycle={hourCycle}
            minuteStep={minuteStep}
          />
        );
      case "dateTime":
        return (
          <DateTimeRangeInput
            {...shared}
            {...(inclusiveEnd ? { onBeforeChange: onInclusiveEnd } : {})}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            isDateDisabled={isDateDisabled}
            defaultTimes={defaultTimes as never}
            timeZone={timeZone}
          />
        );
      case "instant":
        return (
          <DateTimeRangeInput
            {...shared}
            valueType="instant"
            timeZone={timeZone ?? "Europe/Berlin"}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            defaultTimes={defaultTimes as never}
          />
        );
      default:
        return (
          <DateRangeInput
            {...shared}
            {...(fixRules ? { onBeforeChange: onFixRule } : {})}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            isDateDisabled={isDateDisabled}
            timeZone={timeZone}
          />
        );
    }
  })();

  return (
    <div dir={dir} style={width === undefined ? undefined : { width }}>
      <label>
        Before <input />
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        {bare ? (
          element
        ) : (
          <Field
            label="Trip"
            mode={mode}
            readOnly={readOnly}
            disabled={disabled}
          >
            {element}
          </Field>
        )}
        <label>
          Next <input />
        </label>
        <button type="submit">Submit</button>
      </form>
      <p data-testid="submitted">{submitted}</p>
      <p data-testid="open-changes">{openChanges.join(" ")}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}

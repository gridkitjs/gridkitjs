import { useState, type MouseEvent } from "react";
import {
  DateInput,
  DateTimeInput,
  Field,
  TimeInput,
  type Density,
  type FieldMessageInput,
  type FieldMode,
  type LabelPosition,
  type PlainDate,
  type TimeZoneDisambiguation,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface DateInputHarnessProps {
  /** Which input: `DateInput` (default), `TimeInput`, or `DateTimeInput` local or instant. */
  readonly input?: "date" | "time" | "dateTime" | "instant";
  /** Draws the input bare, with its own `label`, not in a `Field`. */
  readonly bare?: boolean;
  /** The field's label, "Due" unless given. */
  readonly label?: string;
  readonly labelPosition?: LabelPosition;
  readonly locale?: string;
  readonly defaultValue?: string | null;
  readonly min?: string;
  readonly max?: string;
  /** Days of the month `isDateDisabled` marks. */
  readonly disabledDays?: readonly number[];
  readonly shortcuts?: boolean;
  readonly timeZone?: string;
  readonly hourCycle?: "h12" | "h23";
  readonly precision?: "minute" | "second";
  readonly minuteStep?: number;
  readonly defaultTime?: string;
  readonly disambiguation?: TimeZoneDisambiguation;
  readonly displayFormat?: Intl.DateTimeFormatOptions;
  readonly clearable?: boolean;
  readonly required?: boolean;
  readonly message?: FieldMessageInput | readonly FieldMessageInput[];
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
  readonly dir?: "ltr" | "rtl";
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A date, time or date-time input in a `Field` labelled "Due" (or drawn
 * bare), inside a `<form>`, with a "Next" field after it. Every handler
 * call is logged in order in the "Events" list, `onClear` included; "Clear
 * events" empties it without taking focus, and a submit writes the form's
 * `FormData` to "submitted".
 */
export default function DateInputHarness({
  input = "date",
  bare = false,
  label = "Due",
  labelPosition,
  disabledDays,
  dir,
  mode,
  readOnly,
  disabled,
  density,
  min,
  max,
  defaultValue,
  hourCycle,
  precision,
  minuteStep,
  defaultTime,
  disambiguation,
  timeZone,
  ...props
}: DateInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const shared = {
    ...props,
    ...(bare ? { label, mode, readOnly, disabled, density } : {}),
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
  };
  const isDateDisabled =
    disabledDays === undefined
      ? undefined
      : (date: PlainDate) => disabledDays.includes(Number(date.slice(8, 10)));
  // The harness hands every input its ISO strings as they come from a spec.
  const element = (() => {
    switch (input) {
      case "time":
        return (
          <TimeInput
            {...shared}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            hourCycle={hourCycle}
            precision={precision}
            minuteStep={minuteStep}
          />
        );
      case "dateTime":
        return (
          <DateTimeInput
            {...shared}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            isDateDisabled={isDateDisabled}
            hourCycle={hourCycle}
            precision={precision}
            minuteStep={minuteStep}
            defaultTime={defaultTime as never}
            timeZone={timeZone}
          />
        );
      case "instant":
        return (
          <DateTimeInput
            {...shared}
            valueType="instant"
            timeZone={timeZone ?? "Europe/Berlin"}
            disambiguation={disambiguation}
            defaultValue={defaultValue as never}
            min={min as never}
            max={max as never}
            hourCycle={hourCycle}
            precision={precision}
          />
        );
      default:
        return (
          <DateInput
            {...shared}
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
    <div dir={dir}>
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
            label={label}
            labelPosition={labelPosition}
            mode={mode}
            readOnly={readOnly}
            disabled={disabled}
            density={density}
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
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}

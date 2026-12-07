import { useState, type MouseEvent } from "react";
import {
  DateRangeInput,
  Field,
  type DurationLike,
  type FieldMode,
  type PlainDate,
  type PopupOpenChange,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface DateRangeInputHarnessProps {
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
  readonly clearable?: boolean;
  readonly required?: boolean;
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly dir?: "ltr" | "rtl";
  /** The picker button and popup; on unless `false`. */
  readonly picker?: boolean;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A date range input in a `Field` labelled "Trip" (or drawn
 * bare), inside a `<form>`, with a "Before" field above it and a "Next"
 * field after it. Every handler call is logged in order in the "Events"
 * list with the range's details; "Clear events" empties it without
 * taking focus, a submit writes the form's `FormData` to "submitted", and
 * each `onOpenChange` call is written to "open changes" as `open:reason`.
 */
export default function DateRangeInputHarness({
  bare = false,
  disabledDays,
  dir,
  mode,
  readOnly,
  disabled,
  min,
  max,
  defaultValue,
  timeZone,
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
  };
  const isDateDisabled =
    disabledDays === undefined
      ? undefined
      : (date: PlainDate) => disabledDays.includes(Number(date.slice(8, 10)));
  // The harness hands the input its ISO strings as they come from a spec.
  const element = (
    <DateRangeInput
      {...shared}
      defaultValue={defaultValue as never}
      min={min as never}
      max={max as never}
      isDateDisabled={isDateDisabled}
      timeZone={timeZone}
    />
  );

  return (
    <div dir={dir}>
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

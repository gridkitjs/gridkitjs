import { useState, type MouseEvent } from "react";
import {
  DurationInput,
  Field,
  type DurationNotation,
  type DurationUnit,
  type FieldMessageInput,
  type FieldMode,
  type NumberStepEvent,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface DurationInputHarnessProps {
  /** Draws the input bare, with its own `label`, not in a `Field`. */
  readonly bare?: boolean;
  /** The field's label, "Time spent" unless given. */
  readonly label?: string;
  readonly locale?: string;
  readonly defaultValue?: number | null;
  readonly valueUnit?: DurationUnit;
  readonly inputUnit?: "minute" | "hour";
  readonly precision?: "minute" | "second";
  readonly notation?: DurationNotation;
  readonly hoursPerDay?: number;
  readonly allowNegative?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly largeStep?: number;
  readonly required?: boolean;
  readonly clearable?: boolean;
  readonly message?: FieldMessageInput | readonly FieldMessageInput[];
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A `DurationInput` in a `Field` labelled "Time spent" (or drawn bare),
 * inside a `<form>`, with a "Next" field after it. Every handler call is
 * logged in order in the "Events" list, `onStep` included; "Clear events"
 * empties it without taking focus, and a submit writes the form's
 * `FormData` to "submitted".
 */
export default function DurationInputHarness({
  bare = false,
  label = "Time spent",
  mode,
  readOnly,
  disabled,
  ...props
}: DurationInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const element = (
    <DurationInput
      {...props}
      {...(bare ? { label, mode, readOnly, disabled } : {})}
      onFocus={record("onFocus")}
      onBeforeInput={record("onBeforeInput")}
      onInput={record("onInput")}
      onBeforeChange={record("onBeforeChange")}
      onChange={record("onChange")}
      onValidate={record("onValidate")}
      onBeforeCommit={record("onBeforeCommit")}
      onCommit={record("onCommit")}
      onBlur={record("onBlur")}
      onClear={(event: Omit<AnyFieldEvent, "value" | "text">) => {
        record("onClear")({ ...event, value: null, text: "" });
      }}
      onStep={(event: NumberStepEvent<number>) => {
        record("onStep")({ ...event, text: "" });
      }}
    />
  );

  return (
    <div>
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
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}

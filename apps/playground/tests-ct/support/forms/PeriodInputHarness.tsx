import { useState, type MouseEvent } from "react";
import {
  Field,
  PeriodInput,
  type FieldMessageInput,
  type FieldMode,
  type LabelPosition,
  type PeriodGranularity,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface PeriodInputHarnessProps {
  readonly granularity?: PeriodGranularity;
  /** Draws the input bare, with its own `label`, not in a `Field`. */
  readonly bare?: boolean;
  /** The field's label, "Period" unless given. */
  readonly label?: string;
  readonly labelPosition?: LabelPosition;
  readonly locale?: string;
  readonly defaultValue?: string | null;
  readonly min?: string;
  readonly max?: string;
  readonly fiscalYearStart?: number;
  readonly fiscalYearNamedBy?: "start" | "end";
  readonly shortcuts?: boolean;
  readonly required?: boolean;
  readonly clearable?: boolean;
  readonly message?: FieldMessageInput | readonly FieldMessageInput[];
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly dir?: "ltr" | "rtl";
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A `PeriodInput` in a `Field` labelled "Period" (or drawn bare), inside a
 * `<form>`, with a "Next" field after it. Every handler call is logged in
 * order in the "Events" list; "Clear events" empties it without taking
 * focus, and a submit writes the form's `FormData` to "submitted".
 */
export default function PeriodInputHarness({
  bare = false,
  label = "Period",
  labelPosition,
  dir,
  mode,
  readOnly,
  disabled,
  defaultValue,
  min,
  max,
  ...props
}: PeriodInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  // The harness hands the input its periods as they come from a spec.
  const element = (
    <PeriodInput
      {...props}
      {...(bare ? { label, mode, readOnly, disabled } : {})}
      defaultValue={defaultValue as never}
      min={min as never}
      max={max as never}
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
    />
  );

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

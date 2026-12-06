import { useState, type MouseEvent } from "react";
import {
  Field,
  TransferList,
  type ChoiceOption,
  type Density,
  type FieldMessageInput,
  type FieldMode,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface TransferListHarnessProps {
  /** Five fruits, Cherry disabled (`"fruits"`), or `many` numbered options. */
  readonly options?: "fruits" | "many";
  readonly many?: number;
  readonly defaultValue?: readonly string[] | null;
  readonly name?: string;
  readonly required?: boolean;
  readonly message?: FieldMessageInput;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
  readonly dir?: "ltr" | "rtl";
  readonly searchable?: boolean;
  readonly orderable?: boolean;
  readonly maxCount?: number;
  readonly minCount?: number;
  /** The width of the box around the form, a CSS length. */
  readonly width?: string;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

const FRUIT_NAMES = ["Apple", "Banana", "Cherry", "Date", "Elderberry"];

function listed(kind: "fruits" | "many", many: number): ChoiceOption<string>[] {
  return kind === "many"
    ? Array.from({ length: many }, (_, index) => ({
        value: `o${String(index + 1)}`,
        label: `Option ${String(index + 1)}`,
      }))
    : FRUIT_NAMES.map((label) => ({
        value: label.toLowerCase(),
        label,
        disabled: label === "Cherry",
      }));
}

/**
 * A `TransferList` in a `Field` labelled "Fruit", inside a `<form>` with
 * an input before and after it and "Submit" and "Reset" buttons. Every
 * handler call is logged in order in the "Events" list, which "Clear
 * events" empties without taking focus; a submit writes the form's
 * `FormData` to "submitted", and the last value `onChange` gave shows in
 * "value".
 */
export default function TransferListHarness({
  options = "fruits",
  many = 50,
  defaultValue = null,
  required,
  message,
  mode,
  readOnly,
  disabled,
  density,
  dir,
  width,
  ...props
}: TransferListHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const [value, setValue] = useState<unknown>("none");

  return (
    <div dir={dir} style={width === undefined ? undefined : { width }}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        <label>
          Before <input />
        </label>
        <Field
          label="Fruit"
          required={required}
          message={message}
          mode={mode}
          readOnly={readOnly}
          disabled={disabled}
          density={density}
        >
          <TransferList
            {...props}
            options={listed(options, many)}
            defaultValue={defaultValue}
            onFocus={record("onFocus")}
            onBeforeChange={record("onBeforeChange")}
            onChange={(event: AnyFieldEvent) => {
              record("onChange")(event);
              setValue(event.value);
            }}
            onValidate={record("onValidate")}
            onBeforeCommit={record("onBeforeCommit")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
          />
        </Field>
        <label>
          Next <input />
        </label>
        <button type="submit">Submit</button>
        <button type="reset">Reset</button>
      </form>
      <p data-testid="submitted">{submitted}</p>
      <p data-testid="value">{JSON.stringify(value)}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}

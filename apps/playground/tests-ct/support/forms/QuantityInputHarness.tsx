import { useState, type MouseEvent } from "react";
import {
  Field,
  QuantityInput,
  type Density,
  type FieldMode,
  type Quantity,
  type UnitOption,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";

/** Pieces, kilograms and pallets, each with its own decimals. */
const STOCK_UNITS: readonly UnitOption[] = [
  { value: "pcs", label: "pcs", maximumFractionDigits: 0 },
  {
    value: "kg",
    intlUnit: "kilogram",
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  },
  { value: "pallet", label: "pallets", maximumFractionDigits: 0 },
];

export interface QuantityInputHarnessProps {
  readonly locale?: string;
  readonly dir?: "ltr" | "rtl";
  /** A fixed unit, drawn beside the quantity. */
  readonly unit?: string | UnitOption;
  /** The units the picker lists; pieces, kilograms and pallets by default. */
  readonly units?: readonly (string | UnitOption)[];
  readonly defaultUnit?: string;
  readonly defaultValue?: Quantity | null;
  readonly unitDisplay?: "short" | "narrow" | "long";
  readonly stepper?: "none" | "end" | "split";
  readonly min?: number;
  readonly max?: number;
  readonly required?: boolean;
  readonly name?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A `QuantityInput` in a `Field` labelled "Stock", inside a `<form>`, with
 * a "Next" field after it. Every handler call is logged in order in the
 * "Events" list with the quantity's details; "Clear events" empties it
 * without taking focus, and a submit writes the form's `FormData` to
 * "submitted".
 */
export default function QuantityInputHarness({
  dir,
  mode,
  readOnly,
  disabled,
  density,
  unit,
  units = STOCK_UNITS,
  ...props
}: QuantityInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");

  return (
    <div dir={dir}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        <Field
          label="Stock"
          mode={mode}
          readOnly={readOnly}
          disabled={disabled}
          density={density}
        >
          <QuantityInput
            {...props}
            {...(unit === undefined ? { units } : { unit })}
            onFocus={record("onFocus")}
            onInput={record("onInput")}
            onChange={record("onChange")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
          />
        </Field>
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

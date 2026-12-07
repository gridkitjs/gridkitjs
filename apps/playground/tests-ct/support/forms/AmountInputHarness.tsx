import { useMemo, useState, type MouseEvent } from "react";
import {
  AmountInput,
  Field,
  type Amount,
  type ChoiceOption,
  type Density,
  type FieldMode,
  type OptionSource,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";

export interface AmountInputHarnessProps {
  readonly locale?: string;
  readonly dir?: "ltr" | "rtl";
  /** A fixed currency, drawn beside the amount. */
  readonly currency?: string;
  /** The currencies the picker lists. */
  readonly currencies?: readonly string[];
  /** Lists the currencies from a source answering after this many milliseconds, in place of `currencies`. */
  readonly sourceDelay?: number;
  readonly defaultCurrency?: string;
  readonly defaultValue?: Amount | null;
  readonly fractionDigits?: number;
  readonly stepper?: "none" | "end" | "split";
  readonly stepping?: "keys" | "none";
  readonly min?: number;
  readonly max?: number;
  readonly clearable?: boolean;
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

function wait(ms: number, signal: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = signal instanceof AbortSignal ? signal : null;
    const timer = setTimeout(resolve, ms);
    abort?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/** The currencies as options from a server that answers after `delay`. */
function delayedCurrencies(
  codes: readonly string[],
  delay: number,
): OptionSource<ChoiceOption<string>> {
  const options = codes.map((code) => ({ value: code, label: code }));
  return {
    debounce: 0,
    search: async ({ signal }) => {
      await wait(delay, signal);
      return options;
    },
    resolve: async (keys, { signal }) => {
      await wait(delay, signal);
      return options.filter((option) => keys.includes(option.value));
    },
  };
}

/**
 * An `AmountInput` in a `Field` labelled "Price", inside a `<form>`, with
 * a "Next" field after it. Every handler call is logged in order in the
 * "Events" list with the amount's details; "Clear events" empties it
 * without taking focus, and a submit writes the form's `FormData` to
 * "submitted".
 */
export default function AmountInputHarness({
  dir,
  mode,
  readOnly,
  disabled,
  density,
  currencies,
  sourceDelay,
  ...props
}: AmountInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const source = useMemo(
    () =>
      sourceDelay === undefined
        ? undefined
        : delayedCurrencies(currencies ?? [], sourceDelay),
    [currencies, sourceDelay],
  );

  return (
    <div dir={dir}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        <Field
          label="Price"
          mode={mode}
          readOnly={readOnly}
          disabled={disabled}
          density={density}
        >
          <AmountInput
            {...props}
            {...(source === undefined
              ? { currencies }
              : { currencySource: source })}
            onFocus={record("onFocus")}
            onInput={record("onInput")}
            onBeforeChange={record("onBeforeChange")}
            onChange={record("onChange")}
            onValidate={record("onValidate")}
            onBeforeCommit={record("onBeforeCommit")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
            onOpenChange={(change) => {
              record("onOpenChange")({
                value: change.open,
                text: change.reason,
                nativeEvent: null,
              });
            }}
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

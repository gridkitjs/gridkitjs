import { useRef, useState, type MouseEvent } from "react";
import {
  Field,
  Select,
  TextInput,
  type ChoiceHandle,
  type ChoiceOption,
  type Density,
  type DisabledOptions,
  type FieldMessageInput,
  type FieldMode,
  type OptionColumn,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";

export interface SelectHarnessProps {
  readonly searchable?: boolean;
  readonly clearable?: boolean;
  /** The countries under their continents. */
  readonly grouped?: boolean;
  /** Each country with its capital and dialling code, in columns. */
  readonly columns?: boolean;
  /** Each country drawn by `renderOption`, its code in a badge. */
  readonly template?: boolean;
  /** Germany disabled. */
  readonly disabledGermany?: boolean;
  readonly disabledOptions?: DisabledOptions;
  /** This many numbered options in place of the countries. */
  readonly many?: number;
  readonly defaultValue?: string | null;
  readonly placeholder?: string;
  readonly required?: boolean;
  readonly loading?: boolean;
  readonly message?: FieldMessageInput;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
  readonly dir?: "ltr" | "rtl";
}

interface Country {
  readonly continent: string;
  readonly capital: string;
  readonly dial: string;
}

const COUNTRIES: readonly ChoiceOption<string, Country>[] = [
  ["at", "Austria", "Europe", "Vienna", "+43"],
  ["br", "Brazil", "Americas", "Brasília", "+55"],
  ["ca", "Canada", "Americas", "Ottawa", "+1"],
  ["fr", "France", "Europe", "Paris", "+33"],
  ["de", "Germany", "Europe", "Berlin", "+49"],
  ["jp", "Japan", "Asia", "Tokyo", "+81"],
  ["mx", "Mexico", "Americas", "Mexico City", "+52"],
  ["nl", "Netherlands", "Europe", "Amsterdam", "+31"],
].map(([value, label, continent, capital, dial]) => ({
  value: value ?? "",
  label: label ?? "",
  data: {
    continent: continent ?? "",
    capital: capital ?? "",
    dial: dial ?? "",
  },
  columns: { capital: capital ?? "", dial: dial ?? "" },
}));

const COLUMNS: readonly OptionColumn[] = [
  { id: "label", header: "Country" },
  { id: "capital", header: "Capital" },
  { id: "dial", header: "Code", width: "4rem", align: "end" },
];

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

function countryOptions(
  grouped: boolean,
  disabledGermany: boolean,
): ChoiceOption<string, Country>[] {
  const options = COUNTRIES.map((option) =>
    disabledGermany && option.value === "de"
      ? { ...option, disabled: true }
      : option,
  );
  if (!grouped) {
    return options;
  }
  const order = ["Americas", "Asia", "Europe"];
  return order.flatMap((continent) =>
    options
      .filter((option) => option.data?.continent === continent)
      .map((option) => ({ ...option, group: continent })),
  );
}

function numberedOptions(count: number): ChoiceOption<string, Country>[] {
  return Array.from({ length: count }, (_, index) => ({
    value: `n${String(index + 1)}`,
    label: `Option ${String(index + 1)}`,
  }));
}

/**
 * A `Select` of countries in a `Field` labelled "Country", inside a
 * `<form>` between a "Before" and an "After" field. Every handler call is
 * logged in order in the "Events" list: `onOpenChange` as its reason then
 * `open` or `close`, `onQueryChange` with its source, `onHighlightChange`
 * with how the highlight moved. A submit the browser allows writes the
 * form's `FormData` to "submitted". Above the form, out of the popup's
 * way, "Open" and "Close" call the handle and "Clear events" empties the
 * log, none of them taking focus; a press on one is outside the popup, so
 * it closes an open one.
 */
export default function SelectHarness({
  searchable,
  clearable,
  grouped = false,
  columns = false,
  template = false,
  disabledGermany = false,
  disabledOptions,
  many,
  defaultValue = null,
  placeholder,
  required,
  loading,
  message,
  mode,
  readOnly,
  disabled,
  density,
  dir,
}: SelectHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const handle = useRef<ChoiceHandle<string>>(null);
  const options =
    many === undefined
      ? countryOptions(grouped, disabledGermany)
      : numberedOptions(many);

  return (
    <div dir={dir}>
      <p data-testid="submitted">{submitted}</p>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          handle.current?.open();
        }}
      >
        Open
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          handle.current?.close();
        }}
      >
        Close
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field label="Country" required={required}>
          <Select<string, Country>
            name="country"
            options={options}
            searchable={searchable}
            clearable={clearable}
            columns={columns ? COLUMNS : undefined}
            renderOption={
              template
                ? (option, state) => (
                    <span data-testid="template">
                      <span>{option.label}</span>{" "}
                      <span className="badge">
                        {option.value.toUpperCase()}
                      </span>
                      {state.active ? " (active)" : ""}
                    </span>
                  )
                : undefined
            }
            disabledOptions={disabledOptions}
            defaultValue={defaultValue}
            placeholder={placeholder}
            loading={loading}
            message={message}
            mode={mode}
            readOnly={readOnly}
            disabled={disabled}
            density={density}
            handleRef={handle}
            onFocus={record("onFocus")}
            onInput={record("onInput")}
            onBeforeChange={record("onBeforeChange")}
            onChange={record("onChange")}
            onValidate={record("onValidate")}
            onBeforeCommit={record("onBeforeCommit")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
            onClear={(event) => {
              record("onClear")({ ...event, value: null, text: "" });
            }}
            onOpenChange={(change) => {
              record("onOpenChange")({
                value: change.open,
                text: "",
                source: change.reason,
                trigger: change.open ? "open" : "close",
                nativeEvent: null,
              });
            }}
            onQueryChange={(event) => {
              record("onQueryChange")({
                value: event.query,
                previousValue: event.previousQuery,
                text: event.query,
                source: event.source,
                nativeEvent: event.nativeEvent,
              });
            }}
            onHighlightChange={(event) => {
              record("onHighlightChange")({
                value: event.option?.value ?? null,
                previousValue: event.previousOption?.value ?? null,
                text: event.option?.label ?? "",
                source: event.by,
                nativeEvent: event.nativeEvent,
              });
            }}
          />
        </Field>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
      </form>
      <EventList events={events} />
    </div>
  );
}

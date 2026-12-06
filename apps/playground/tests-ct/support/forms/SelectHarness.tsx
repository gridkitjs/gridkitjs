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
  type ShowMessages,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";
import {
  fakeSource,
  type FakeSourceConfig,
  type FakeSourceControls,
} from "./fakeSource";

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
  readonly showMessages?: ShowMessages;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
  readonly dir?: "ltr" | "rtl";
  /** The options come from a fake server over them, logged in "Requests". */
  readonly source?: FakeSourceConfig;
  readonly allowCustomValue?: boolean;
  /**
   * An `onCreate` making an option from the text: at once, after 300ms,
   * refusing (`null`) or failing after 300ms.
   */
  readonly create?: "now" | "later" | "refuse" | "fail";
}

export interface Country {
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
export function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

export function countryOptions(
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

export function numberedOptions(
  count: number,
): ChoiceOption<string, Country>[] {
  return Array.from({ length: count }, (_, index) => ({
    value: `n${String(index + 1)}`,
    label: `Option ${String(index + 1)}`,
  }));
}

/** A request log a fake source writes to, shown as "Requests". */
export function useRequestLog(): {
  readonly requests: readonly string[];
  readonly controls: FakeSourceControls;
  readonly failNext: () => void;
} {
  const [requests, setRequests] = useState<readonly string[]>([]);
  const [{ controls, failNext }] = useState(() => {
    let fails = false;
    return {
      controls: {
        takeFailure: () => {
          const failing = fails;
          fails = false;
          return failing;
        },
        log: (line: string) => {
          setRequests((lines) => [...lines, line]);
        },
      } satisfies FakeSourceControls,
      failNext: () => {
        fails = true;
      },
    };
  });
  return { requests, controls, failNext };
}

/** "Fail next request" and "Reload", then the requests a fake source logged. */
export function SourceControls({
  requests,
  failNext,
  onReload,
}: {
  readonly requests: readonly string[];
  readonly failNext: () => void;
  readonly onReload: () => void;
}) {
  return (
    <div>
      <button type="button" onMouseDown={keepFocus} onClick={failNext}>
        Fail next request
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={onReload}>
        Reload
      </button>
      <ol data-testid="requests">
        {requests.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ol>
    </div>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * A `Select` of countries in a `Field` labelled "Country", inside a
 * `<form>` between a "Before" and an "After" field. Every handler call is
 * logged in order in the "Events" list: `onOpenChange` as its reason then
 * `open` or `close`, `onQueryChange` with its source, `onHighlightChange`
 * with how the highlight moved. A submit the browser allows writes the
 * form's `FormData` to "submitted", and "Reset" resets the form. Above the form, out of the popup's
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
  showMessages,
  mode,
  readOnly,
  disabled,
  density,
  dir,
  source,
  allowCustomValue,
  create,
}: SelectHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const handle = useRef<ChoiceHandle<string>>(null);
  const options =
    many === undefined
      ? countryOptions(grouped, disabledGermany)
      : numberedOptions(many);
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    source === undefined ? undefined : fakeSource(options, source, controls),
  );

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
      {server !== undefined && (
        <SourceControls
          requests={requests}
          failNext={failNext}
          onReload={() => {
            handle.current?.reload();
          }}
        />
      )}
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
            options={server === undefined ? options : undefined}
            source={server}
            allowCustomValue={allowCustomValue}
            onCreate={
              create === undefined
                ? undefined
                : async (event) => {
                    record("onCreate")({
                      value: event.text,
                      text: event.text,
                      source: "create",
                      nativeEvent: event.nativeEvent,
                    });
                    if (create === "later" || create === "fail") {
                      await wait(300);
                    }
                    if (create === "fail") {
                      throw new Error("Could not create");
                    }
                    return create === "refuse"
                      ? null
                      : { value: event.text.toLowerCase(), label: event.text };
                  }
            }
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
            showMessages={showMessages}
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
        <button type="reset" onMouseDown={keepFocus}>
          Reset
        </button>
      </form>
      <EventList events={events} />
    </div>
  );
}

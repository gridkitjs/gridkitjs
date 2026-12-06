import { useRef, useState } from "react";
import {
  Field,
  Select,
  TextInput,
  type ChoiceHandle,
  type FieldMode,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";
import type { FakeSourceConfig } from "./fakeSource";
import { fakeSource } from "./fakeSource";
import {
  countryOptions,
  keepFocus,
  numberedOptions,
  SourceControls,
  useRequestLog,
  type Country,
} from "./SelectHarness";

export interface MultiSelectHarnessProps {
  readonly searchable?: boolean;
  readonly clearable?: boolean;
  readonly maxCount?: number;
  readonly minCount?: number;
  readonly selectAll?: boolean;
  readonly maxChips?: number;
  /** Germany disabled. */
  readonly disabledGermany?: boolean;
  /** This many numbered options in place of the countries. */
  readonly many?: number;
  readonly defaultValue?: readonly string[] | null;
  readonly required?: boolean;
  readonly placeholder?: string;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  /** The form's width in pixels, to make the chips overflow. */
  readonly width?: number;
  /** The options come from a fake server over them, logged in "Requests". */
  readonly source?: FakeSourceConfig;
}

/**
 * A `Select` with `multiple` of countries in a `Field` labelled
 * "Countries", inside a `<form>` between a "Before" and an "After" field.
 * Every handler call is logged in order in the "Events" list, and a
 * submit writes the form's `FormData` to "submitted", and "Reset" resets
 * the form. Above the form,
 * "Clear events", "Wider" (which makes the form 600px wide) and
 * "Too many" (which sets five countries from code) take no focus.
 */
export default function MultiSelectHarness({
  searchable,
  clearable,
  maxCount,
  minCount,
  selectAll,
  maxChips,
  disabledGermany = false,
  many,
  defaultValue = null,
  required,
  placeholder,
  mode,
  readOnly,
  width,
  source,
}: MultiSelectHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const [formWidth, setFormWidth] = useState(width);
  const handle = useRef<ChoiceHandle<readonly string[]>>(null);
  const options =
    many === undefined
      ? countryOptions(false, disabledGermany)
      : numberedOptions(many);
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    source === undefined ? undefined : fakeSource(options, source, controls),
  );

  return (
    <div>
      <p data-testid="submitted">{submitted}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          setFormWidth(600);
        }}
      >
        Wider
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          handle.current?.setValue(["at", "br", "ca", "fr", "jp"]);
        }}
      >
        Too many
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
        style={formWidth === undefined ? undefined : { width: formWidth }}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field label="Countries" required={required}>
          <Select<string, Country>
            multiple
            name="countries"
            options={server === undefined ? options : undefined}
            source={server}
            searchable={searchable}
            clearable={clearable}
            maxCount={maxCount}
            minCount={minCount}
            selectAll={selectAll}
            maxChips={maxChips}
            defaultValue={defaultValue}
            placeholder={placeholder}
            mode={mode}
            readOnly={readOnly}
            handleRef={handle}
            onFocus={record("onFocus")}
            onChange={record("onChange")}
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

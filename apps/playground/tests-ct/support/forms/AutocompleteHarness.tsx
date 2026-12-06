import { useRef, useState } from "react";
import {
  Autocomplete,
  Field,
  TextInput,
  type ChoiceHandle,
  type ChoiceOption,
  type DisabledOptions,
  type FieldMode,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";
import { fakeSource, type FakeSourceConfig } from "./fakeSource";
import { keepFocus, SourceControls, useRequestLog } from "./SelectHarness";

export interface AutocompleteHarnessProps {
  readonly inlineComplete?: boolean;
  readonly clearable?: boolean;
  /** Lyon disabled. */
  readonly disabledLyon?: boolean;
  readonly disabledOptions?: DisabledOptions;
  readonly defaultValue?: string | null;
  readonly required?: boolean;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  /** The cities come from a fake server over them, logged in "Requests". */
  readonly source?: FakeSourceConfig;
}

export const CITIES: readonly ChoiceOption<string>[] = [
  "Amsterdam",
  "Berlin",
  "Lisbon",
  "London",
  "Lyon",
  "Madrid",
  "Paris",
  "Parma",
  "Prague",
  "Zürich",
].map((label) => ({ value: label.toLowerCase(), label }));

/**
 * An `Autocomplete` of cities in a `Field` labelled "City", inside a
 * `<form>` between a "Before" and an "After" field. Every handler call is
 * logged in order in the "Events" list, the field's events with their
 * `option` and `query`; a submit writes the form's `FormData` to "submitted".
 * "Open" and "Clear events" sit above the form and take no focus.
 */
export default function AutocompleteHarness({
  inlineComplete,
  clearable,
  disabledLyon = false,
  disabledOptions,
  defaultValue = null,
  required,
  mode,
  readOnly,
  disabled,
  source,
}: AutocompleteHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const handle = useRef<ChoiceHandle<string>>(null);
  const options = CITIES.map((option) =>
    disabledLyon && option.value === "lyon"
      ? { ...option, disabled: true }
      : option,
  );
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    source === undefined ? undefined : fakeSource(options, source, controls),
  );
  return (
    <div>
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
        <Field label="City" required={required}>
          <Autocomplete
            name="city"
            options={server === undefined ? options : undefined}
            source={server}
            inlineComplete={inlineComplete}
            clearable={clearable}
            disabledOptions={disabledOptions}
            defaultValue={defaultValue}
            mode={mode}
            readOnly={readOnly}
            disabled={disabled}
            handleRef={handle}
            onFocus={record("onFocus")}
            onInput={record("onInput")}
            onChange={record("onChange")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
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

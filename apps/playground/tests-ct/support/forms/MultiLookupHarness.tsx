import { useRef, useState } from "react";
import { Field, Form, TextInput, type ShowMessages } from "@gridkitjs/forms";
import { Lookup, type LookupHandle } from "@gridkitjs/forms-lookup";
import {
  createRecordSource,
  customerOption,
  customers,
  type Customer,
  type RecordSourceConfig,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus, SourceControls, useRequestLog } from "./SelectHarness";

export interface MultiLookupHarnessProps {
  /** The customers come from a server over them, logged in "Requests"; without it, the first 40 are a local list. */
  readonly source?: RecordSourceConfig;
  readonly defaultValue?: readonly number[] | null;
  readonly maxCount?: number;
  readonly showMessages?: ShowMessages;
  readonly readOnly?: boolean;
}

const LOCAL = customers.slice(0, 40).map(customerOption);

/**
 * A `Lookup` with `multiple` of customers in a `Field` labelled
 * "Recipients", inside a `Form` between a "Before" and an "After" field.
 * Every handler call is logged in order in the "Events" list, the
 * field's events with their `match`. A submit the browser allows writes
 * the form's `FormData` to "submitted"; "Clear events" takes no focus.
 */
export default function MultiLookupHarness({
  source,
  defaultValue = null,
  maxCount,
  showMessages,
  readOnly,
}: MultiLookupHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const handle = useRef<LookupHandle<readonly number[]>>(null);
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    source === undefined ? undefined : createRecordSource(source, controls),
  );
  const valueOptions = customers
    .filter((customer) => defaultValue?.includes(customer.id) === true)
    .map(customerOption);
  return (
    <div>
      <p data-testid="submitted">{submitted}</p>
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
      <Form
        aria-label="Message"
        showMessages={showMessages}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field label="Recipients">
          <Lookup<number, Customer>
            multiple
            name="recipients"
            options={server === undefined ? LOCAL : undefined}
            source={server}
            valueOptions={valueOptions}
            defaultValue={defaultValue}
            maxCount={maxCount}
            readOnly={readOnly}
            handleRef={handle}
            onFocus={record("onFocus")}
            onChange={record("onChange")}
            onValidate={record("onValidate")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
          />
        </Field>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
      </Form>
      <EventList events={events} />
    </div>
  );
}

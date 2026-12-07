import { useState } from "react";
import { DateInput, Field, Form, Select, TextInput } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupPicker,
  type PickerQuery,
} from "@gridkitjs/forms-lookup";
import {
  createCustomerLoad,
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { SourceControls, useRequestLog } from "./SelectHarness";

export interface LookupGridHarnessProps {
  /** The rows come from a server over the customers, a page at a time, its queries logged in "Requests"; else the first 40 are the picker's rows. */
  readonly server?: boolean;
  /** Milliseconds a server answer takes. Default 0. */
  readonly delay?: number;
  /** A server query searching for this text takes 800 ms, and answers even once it is aborted, as a server that ignores the signal would. */
  readonly slowText?: string;
  /** Rows on a server page. Default 10. */
  readonly pageSize?: number;
  readonly multiple?: boolean;
  /** The value's keys. */
  readonly value?: readonly number[];
  /** Code and Name search fields in place of the default one. */
  readonly searchFields?: boolean;
  /** The Name column drawn by a template of the harness's, a toolbar, and sortable columns with header menus. */
  readonly customGrid?: boolean;
  /** A DateInput "Due" and a Select "Status" after the lookup, to measure its button against theirs. */
  readonly compare?: boolean;
}

const STATUSES = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

const LOCAL_ROWS = customers.slice(0, 40);
const SLOW_DELAY = 800;

function namedTemplate(row: Customer) {
  return <strong className="harness-name">{row.name.toUpperCase()}</strong>;
}

/**
 * A `Lookup` of customers with a picker, in a `Field` labelled "Customer"
 * inside a `Form` between a "Before" and an "After" field. Every handler
 * call is logged in order in the "Events" list, `onPickerOpenChange` as its
 * reason then `open` or `close`; "records" shows the codes of the last
 * commit's records.
 */
export default function LookupGridHarness({
  server = false,
  delay = 0,
  slowText,
  pageSize = 10,
  multiple = false,
  value = [],
  searchFields = false,
  customGrid = false,
  compare = false,
}: LookupGridHarnessProps) {
  const { events, record } = useEventRecorder();
  const { requests, controls, failNext } = useRequestLog();
  const [records, setRecords] = useState("");
  const [load] = useState(() => {
    const fast = createCustomerLoad({ delay }, controls);
    const slow = createCustomerLoad({ delay: SLOW_DELAY }, controls);
    return (query: PickerQuery<Customer>) =>
      query.search.text === slowText && slowText !== undefined
        ? slow({ ...query, signal: new AbortController().signal })
        : fast(query);
  });
  const common = {
    columns: customGrid
      ? customerColumns.map((column) =>
          column.field === "name"
            ? {
                ...column,
                cellTemplate: ({ row }: { readonly row: Customer }) =>
                  namedTemplate(row),
              }
            : column,
        )
      : customerColumns,
    toOption: customerOption,
    searchFields: searchFields
      ? [
          { id: "code", label: "Code" },
          { id: "name", label: "Name" },
        ]
      : undefined,
    gridProps: customGrid
      ? { toolbar: true, sortableColumns: true, contextMenu: true }
      : undefined,
  };
  const picker: LookupPicker<number, Customer> = server
    ? { ...common, load, pageSize }
    : { ...common, rows: LOCAL_ROWS };
  const valueOptions = customers
    .filter((customer) => value.includes(customer.id))
    .map(customerOption);
  const shared = {
    name: "customer",
    options: LOCAL_ROWS.map(customerOption),
    valueOptions,
    picker,
    onChange: record("onChange"),
    onCommit: (event: {
      readonly value: unknown;
      readonly text: string;
      readonly trigger: string;
      readonly records: readonly Customer[];
      readonly nativeEvent: Event | null;
    }) => {
      record("onCommit")(event);
      setRecords(event.records.map((customer) => customer.code).join(","));
    },
    onPickerOpenChange: (change: {
      readonly open: boolean;
      readonly reason: string;
    }) => {
      record("onPickerOpenChange")({
        value: change.open,
        text: "",
        source: change.reason,
        trigger: change.open ? "open" : "close",
        nativeEvent: null,
      });
    },
  };
  return (
    <div>
      {server && (
        <SourceControls
          requests={requests}
          failNext={failNext}
          onReload={() => undefined}
        />
      )}
      <output data-testid="records">{records}</output>
      <Form aria-label="Order">
        <TextInput label="Before" />
        <Field label="Customer">
          {multiple ? (
            <Lookup<number, Customer>
              {...shared}
              multiple
              defaultValue={value.length === 0 ? null : value}
            />
          ) : (
            <Lookup<number, Customer>
              {...shared}
              defaultValue={value[0] ?? null}
            />
          )}
        </Field>
        {compare && (
          <>
            <Field label="Due">
              <DateInput />
            </Field>
            <Field label="Status">
              <Select options={STATUSES} />
            </Field>
          </>
        )}
        <TextInput label="After" />
      </Form>
      <EventList events={events} />
    </div>
  );
}

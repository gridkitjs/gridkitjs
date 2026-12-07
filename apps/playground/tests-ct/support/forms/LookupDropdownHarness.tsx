import { useState } from "react";
import { Field, Form, TextInput } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupOption,
  type LookupPicker,
  type LookupSource,
} from "@gridkitjs/forms-lookup";
import {
  createRecordSource,
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { SourceControls, useRequestLog } from "./SelectHarness";

export interface LookupDropdownHarnessProps {
  /**
   * Where the records come from: `"local"` the first 40 customers as a
   * local list, `"server"` a server over every customer answering 20 at a
   * time, its requests logged, `"large"` a source holding 10,000 records,
   * answering all of them at once and matching them in the browser.
   * Default `"local"`.
   */
  readonly records?: "local" | "server" | "large";
  readonly multiple?: boolean;
  /** The value's key. */
  readonly defaultValue?: number | null;
  /** The first local option has no `data`. */
  readonly bareOption?: boolean;
}

declare global {
  interface Window {
    /** `performance.now()` as the large source last answered. */
    lookupAnsweredAt?: number;
  }
}

const LOCAL_ROWS = customers.slice(0, 40);

/** 10,000 records, `R-00001` to `R-10000`, named after the customers. */
const LARGE_ROWS: readonly Customer[] = Array.from(
  { length: 10_000 },
  (_unused, index) => {
    const base = customers[index % 500] ?? LOCAL_ROWS[0];
    const id = index + 1;
    return {
      id,
      code: `R-${String(id).padStart(5, "0")}`,
      name: base?.name ?? "Acme",
      city: base?.city ?? "Skopje",
      vat: base?.vat ?? "",
    };
  },
);

/** Every record, at once, matched in the browser; notes when it answered. */
const largeSource: LookupSource<LookupOption<number, Customer>> = {
  filtering: "local",
  debounce: 0,
  search: () => {
    const options = LARGE_ROWS.map(customerOption);
    window.lookupAnsweredAt = performance.now();
    return Promise.resolve({ options, next: null, total: options.length });
  },
  resolve: (keys) =>
    Promise.resolve(
      LARGE_ROWS.filter((row) => keys.includes(row.id)).map(customerOption),
    ),
};

/**
 * A `Lookup` of customers with `dropdown="grid"`, in a `Field` labelled
 * "Customer" inside a `Form` between a "Before" and an "After" field.
 * Every handler call is logged in order in the "Events" list; "records"
 * shows the codes of the last commit's records.
 */
export default function LookupDropdownHarness({
  records = "local",
  multiple = false,
  defaultValue = null,
  bareOption = false,
}: LookupDropdownHarnessProps) {
  const { events, record } = useEventRecorder();
  const { requests, controls, failNext } = useRequestLog();
  const [chosen, setChosen] = useState("");
  const [source] = useState(() =>
    records === "server"
      ? createRecordSource({ delay: 50, pageSize: 20 }, controls)
      : records === "large"
        ? largeSource
        : undefined,
  );
  const picker: LookupPicker<number, Customer> = {
    rows: records === "large" ? LARGE_ROWS : LOCAL_ROWS,
    columns: customerColumns,
    toOption: customerOption,
  };
  const options =
    records === "local"
      ? LOCAL_ROWS.map(customerOption).map((option, index) =>
          bareOption && index === 0 ? { ...option, data: undefined } : option,
        )
      : undefined;
  const valueOptions = customers
    .filter((customer) => customer.id === defaultValue)
    .map(customerOption);
  const shared = {
    name: "customer",
    dropdown: "grid" as const,
    options,
    source,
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
      setChosen(event.records.map((customer) => customer.code).join(","));
    },
  };
  return (
    <div>
      {records === "server" && (
        <SourceControls
          requests={requests}
          failNext={failNext}
          onReload={() => undefined}
        />
      )}
      <output data-testid="records">{chosen}</output>
      <Form aria-label="Order">
        <TextInput label="Before" />
        <Field label="Customer">
          {multiple ? (
            <Lookup<number, Customer>
              {...shared}
              multiple
              defaultValue={defaultValue === null ? null : [defaultValue]}
            />
          ) : (
            <Lookup<number, Customer> {...shared} defaultValue={defaultValue} />
          )}
        </Field>
        <TextInput label="After" />
      </Form>
      <EventList events={events} />
    </div>
  );
}

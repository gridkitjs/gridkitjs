import { useState } from "react";
import { Field, Form, TextInput } from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import { customerOption, customers } from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus } from "./SelectHarness";

export interface LookupRecentHarnessProps {
  /** Turns recent values on, kept under this key. */
  readonly recentKey?: string;
  readonly recentCount?: number;
  readonly multiple?: boolean;
}

const OPTIONS = customers.slice(0, 40).map(customerOption);

/**
 * A `Lookup` of the first 40 customers, empty, in a `Field` labelled
 * "Customer" inside a `Form` between a "Before" and an "After" field.
 * "Remount" mounts the lookup again, as a page loaded again would, and
 * takes no focus. Its events are logged in "Events".
 */
export default function LookupRecentHarness({
  recentKey,
  recentCount,
  multiple = false,
}: LookupRecentHarnessProps) {
  const { events, record } = useEventRecorder();
  const [mounts, setMounts] = useState(0);
  const shared = {
    name: "customer",
    options: OPTIONS,
    recentKey,
    recentCount,
    onChange: record("onChange"),
    onCommit: record("onCommit"),
  };
  return (
    <div>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          setMounts((count) => count + 1);
        }}
      >
        Remount
      </button>
      <Form aria-label="Order">
        <TextInput label="Before" />
        <Field label="Customer">
          {multiple ? (
            <Lookup key={mounts} {...shared} multiple />
          ) : (
            <Lookup key={mounts} {...shared} />
          )}
        </Field>
        <TextInput label="After" />
      </Form>
      <EventList events={events} />
    </div>
  );
}

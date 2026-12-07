import { useState } from "react";
import { Form } from "@gridkitjs/forms";
import {
  Lookup,
  type CreateEvent,
  type LookupDescription,
  type LookupOption,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { Toggle } from "../../forms/demos/TextInputDemo";
import { useEventReporter } from "../../forms/eventLog";
import {
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../records";
import { useLookupLog } from "./lookupLog";

const DESCRIPTIONS: readonly LookupDescription<number, Customer>[] = [
  { id: "description", label: "Name" },
  { id: "city", label: "City", width: "8rem" },
];

const SEARCH_FIELDS = [
  { id: "code", label: "Code" },
  { id: "name", label: "Name" },
];

const FIRST_NEW_ID = 10_000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Lookups that create records and open the one chosen. The records live
 * in the page, so one created joins the suggestions and the picker's grid;
 * creating can wait, as a server would, or fail. The open-record control
 * reports to the log, or is a link to `#customer-<code>`.
 */
export function CustomerActionsDemo() {
  const [records, setRecords] = useState(() => customers.slice(0, 60));
  const [slow, setSlow] = useState(true);
  const [failCreate, setFailCreate] = useState(false);
  const [asLink, setAsLink] = useState(false);
  const report = useEventReporter("Lookup (actions)");
  const oneLog = useLookupLog("Lookup (create, open record)");
  const severalLog = useLookupLog("Lookup (create, multiple)");

  async function create(
    event: CreateEvent<Event>,
  ): Promise<LookupOption<number, Customer> | null> {
    report("onCreate")({
      value: event.text,
      text: event.text,
      nativeEvent: event.nativeEvent,
    });
    if (slow) {
      await wait(800);
    }
    if (failCreate) {
      throw new Error("The server refused the new customer");
    }
    const id = FIRST_NEW_ID + records.length;
    const customer: Customer = {
      id,
      code: event.text === "" ? `N-${String(id)}` : event.text.toUpperCase(),
      name: `New customer ${String(id)}`,
      city: "Skopje",
      vat: "",
    };
    setRecords((current) => [...current, customer]);
    return customerOption(customer);
  }

  const options = records.map(customerOption);
  const picker: LookupPicker<number, Customer> = {
    rows: records,
    columns: customerColumns,
    toOption: customerOption,
    searchFields: SEARCH_FIELDS,
  };

  return (
    <DemoSection
      title="Create and open record"
      description="Type a code no customer has (Z-1) and choose its Create row, or press F4 and use New: the record made is chosen. The button after the code opens the chosen customer."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Create waits (800 ms)"
          checked={slow}
          onChange={setSlow}
        />
        <Toggle
          label="Create fails"
          checked={failCreate}
          onChange={setFailCreate}
        />
        <Toggle
          label="Open as a link (recordHref)"
          checked={asLink}
          onChange={setAsLink}
        />
      </div>
      <Form
        aria-label="Actions order"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="One value">
          <DemoField label="Customer" className="sm:col-span-2">
            <Lookup
              {...oneLog}
              name="customer"
              options={options}
              picker={picker}
              defaultValue={5}
              descriptions={DESCRIPTIONS}
              onCreate={create}
              recordHref={
                asLink ? (option) => `#customer-${option.label}` : undefined
              }
              onOpenRecord={(event) => {
                report("onOpenRecord")({
                  value: event.option.value,
                  text: event.record?.name ?? "",
                  nativeEvent: event.nativeEvent,
                });
              }}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Several values">
          <DemoField
            label="Copy to"
            description="A record created joins the chips."
            className="sm:col-span-2"
          >
            <Lookup
              {...severalLog}
              multiple
              options={options}
              picker={picker}
              defaultValue={[3]}
              onCreate={create}
            />
          </DemoField>
        </DemoGroup>
      </Form>
    </DemoSection>
  );
}

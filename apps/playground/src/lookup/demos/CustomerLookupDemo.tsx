import { useMemo, useState } from "react";
import { Form } from "@gridkitjs/forms";
import { Lookup, type LookupDescription } from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { Toggle } from "../../forms/demos/TextInputDemo";
import { useEventReporter } from "../../forms/eventLog";
import {
  createRecordSource,
  customerOption,
  customers,
  type Customer,
} from "../records";
import { useLookupLog } from "./lookupLog";

const DESCRIPTIONS: readonly LookupDescription<number, Customer>[] = [
  { id: "description", label: "Name" },
  { id: "city", label: "City", width: "8rem" },
];

/** A switch the "Fail next request" button arms and the next request takes. */
function failureSwitch() {
  let armed = false;
  return {
    arm: () => {
      armed = true;
    },
    take: () => {
      const fail = armed;
      armed = false;
      return fail;
    },
  };
}

function customersWith(ids: readonly number[]) {
  return customers
    .filter((customer) => ids.includes(customer.id))
    .map(customerOption);
}

const CHOSEN_CUSTOMERS = customersWith([42]);
const CHOSEN_RECIPIENTS = customersWith([3, 12]);
const LOCAL_CUSTOMERS = customers.slice(0, 40).map(customerOption);

/**
 * Customer lookups on a source that answers after a delay, with its
 * requests in the log: type a code (C-0042), part of one or of a name,
 * and leave the field or press Enter. Below, several values as chips,
 * and values whose records are loaded only once they show.
 */
export function CustomerLookupDemo() {
  const [slow, setSlow] = useState(false);
  const [exactCheck, setExactCheck] = useState(true);
  const [descriptionFields, setDescriptionFields] = useState(false);
  const descriptionAppearance = descriptionFields ? "field" : "text";
  const [failure] = useState(failureSwitch);
  const report = useEventReporter("source");
  const source = useMemo(
    () =>
      createRecordSource(
        { delay: slow ? 600 : 150, matchCode: exactCheck },
        {
          takeFailure: failure.take,
          log: (line) => {
            report("request")({ text: line });
          },
        },
      ),
    [slow, exactCheck, failure, report],
  );
  const [customer, setCustomer] = useState<number | null>(42);
  const customerLog = useLookupLog("Lookup");
  const requiredLog = useLookupLog("Lookup (required)");
  const localLog = useLookupLog("Lookup (local)");
  const recipientsLog = useLookupLog("Lookup (multiple)");
  const loadingLog = useLookupLog("Lookup (record not loaded)");
  const missingLog = useLookupLog("Lookup (record missing)");
  const floatingLog = useLookupLog("Lookup (floating label)");

  return (
    <DemoSection
      title="Lookup"
      description="Type a customer's code, or part of a code or a name, then press Enter or Tab. An exact code resolves at once; anything else stays with an error. X-100 matches two records."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Slow source (600 ms)"
          checked={slow}
          onChange={setSlow}
        />
        <Toggle
          label="Exact code check (matchCode)"
          checked={exactCheck}
          onChange={setExactCheck}
        />
        <Toggle
          label="Descriptions as fields (descriptionAppearance)"
          checked={descriptionFields}
          onChange={setDescriptionFields}
        />
        <button
          type="button"
          className="rounded border border-gridkit-line px-2 py-1 text-sm"
          onClick={() => {
            failure.arm();
          }}
        >
          Fail next request
        </button>
      </div>
      <Form
        aria-label="Order"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="From a source">
          <DemoField label="Customer" className="sm:col-span-2">
            <Lookup
              {...customerLog}
              name="customer"
              source={source}
              value={customer}
              onCommit={(event) => {
                customerLog.onCommit(event);
                setCustomer(event.value);
              }}
              valueOptions={CHOSEN_CUSTOMERS}
              descriptionAppearance={descriptionAppearance}
              descriptions={DESCRIPTIONS}
              columns={[
                { id: "label", header: "Code", width: "auto" },
                { id: "description", header: "Name" },
                { id: "city", header: "City", width: "7rem" },
              ]}
              clearable
              placeholder="Code"
            />
          </DemoField>
          <DemoField label="Required, no value" required>
            <Lookup
              {...requiredLog}
              source={source}
              descriptionAppearance={descriptionAppearance}
              descriptions={[{ id: "description", label: "Name" }]}
            />
          </DemoField>
          <DemoField label="Local records (C-0001 to C-0040)">
            <Lookup {...localLog} options={LOCAL_CUSTOMERS} defaultValue={3} />
          </DemoField>
          <DemoField
            label="Floating label"
            labelPosition="floating"
            className="sm:col-span-2"
          >
            <Lookup
              {...floatingLog}
              source={source}
              defaultValue={42}
              valueOptions={CHOSEN_CUSTOMERS}
              descriptionAppearance={descriptionAppearance}
              descriptions={DESCRIPTIONS}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Several values">
          <DemoField
            label="Recipients (up to 5)"
            description="Each code resolved adds a chip; a code no record has stays with an error."
            className="sm:col-span-2"
          >
            <Lookup
              {...recipientsLog}
              multiple
              name="recipients"
              source={source}
              valueOptions={CHOSEN_RECIPIENTS}
              defaultValue={[3, 12]}
              maxCount={5}
              clearable
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="A value whose record is not loaded">
          <DemoField label="Loaded as it shows (42)">
            <Lookup
              {...loadingLog}
              source={source}
              defaultValue={42}
              descriptionAppearance={descriptionAppearance}
              descriptions={[{ id: "description", label: "Name" }]}
            />
          </DemoField>
          <DemoField label="No longer in the source (9999)">
            <Lookup
              {...missingLog}
              source={source}
              defaultValue={9999}
              descriptionAppearance={descriptionAppearance}
              descriptions={[{ id: "description", label: "Name" }]}
            />
          </DemoField>
        </DemoGroup>
        <div>
          <button
            type="submit"
            className="rounded border border-gridkit-line px-3 py-1 text-sm"
          >
            Submit
          </button>
        </div>
      </Form>
    </DemoSection>
  );
}

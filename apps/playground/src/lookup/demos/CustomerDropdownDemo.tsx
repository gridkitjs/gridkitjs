import { useMemo } from "react";
import { Form } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupDescription,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { useEventReporter } from "../../forms/eventLog";
import {
  createRecordSource,
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../records";
import { useLookupLog } from "./lookupLog";

const DESCRIPTIONS: readonly LookupDescription<number, Customer>[] = [
  { id: "description", label: "Name" },
];

const LOCAL_ROWS = customers.slice(0, 120);
const LOCAL_OPTIONS = LOCAL_ROWS.map(customerOption);

const PICKER: LookupPicker<number, Customer> = {
  rows: LOCAL_ROWS,
  columns: customerColumns,
  toOption: customerOption,
};

/**
 * Lookups whose suggestions are a grid in the dropdown
 * (`dropdown="grid"`): one over a list in the page, which sorts by its
 * headers, one over a server answering 20 records a page, its requests
 * in the log, and one choosing several.
 */
export function CustomerDropdownDemo() {
  const report = useEventReporter("dropdown source");
  const source = useMemo(
    () =>
      createRecordSource(
        { delay: 200, pageSize: 20 },
        {
          takeFailure: () => false,
          log: (line) => {
            report("request")({ text: line });
          },
        },
      ),
    [report],
  );
  const localLog = useLookupLog("Lookup (dropdown grid, list)");
  const serverLog = useLookupLog("Lookup (dropdown grid, server)");
  const severalLog = useLookupLog("Lookup (dropdown grid, multiple)");

  return (
    <DemoSection
      title="Dropdown grid"
      description="Type a code or a name, or press ↓, to see the matching records in a grid under the field. ↓ moves into the grid and ↑ from its first row back; Enter or a click chooses a row; Escape, Tab or typing goes back to the field."
    >
      <Form
        aria-label="Dropdown grid order"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="One value">
          <DemoField label="Rows in the page, sortable (C-0001 to C-0120)">
            <Lookup
              {...localLog}
              dropdown="grid"
              options={LOCAL_OPTIONS}
              picker={PICKER}
              descriptions={DESCRIPTIONS}
            />
          </DemoField>
          <DemoField label="From a server, 20 a page">
            <Lookup
              {...serverLog}
              dropdown="grid"
              source={source}
              picker={PICKER}
              descriptions={DESCRIPTIONS}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Several values">
          <DemoField label="Copy to" className="sm:col-span-2">
            <Lookup
              {...severalLog}
              multiple
              dropdown="grid"
              options={LOCAL_OPTIONS}
              picker={PICKER}
              defaultValue={[3, 12]}
              clearable
            />
          </DemoField>
        </DemoGroup>
      </Form>
    </DemoSection>
  );
}

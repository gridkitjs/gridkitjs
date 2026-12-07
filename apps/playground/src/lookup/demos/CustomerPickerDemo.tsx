import { useMemo, useState } from "react";
import { Form } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupDescription,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { Toggle } from "../../forms/demos/TextInputDemo";
import { useEventReporter } from "../../forms/eventLog";
import {
  createCustomerLoad,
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

const SEARCH_FIELDS = [
  { id: "code", label: "Code" },
  { id: "name", label: "Name" },
  { id: "city", label: "City" },
];

/**
 * Lookups whose picker dialog (F4, or the button in the box) chooses from
 * a grid: one over rows held in the page, one over a server that answers a
 * page at a time with its queries in the log, and one choosing several.
 */
export function CustomerPickerDemo() {
  const [slow, setSlow] = useState(false);
  const [gridTools, setGridTools] = useState(false);
  const report = useEventReporter("picker load");
  const load = useMemo(
    () =>
      createCustomerLoad(
        { delay: slow ? 800 : 200 },
        {
          takeFailure: () => false,
          log: (line) => {
            report("request")({ text: line });
          },
        },
      ),
    [slow, report],
  );
  const gridProps = gridTools
    ? { toolbar: true, sortableColumns: true, contextMenu: true }
    : undefined;
  const clientPicker: LookupPicker<number, Customer> = {
    rows: LOCAL_ROWS,
    columns: customerColumns,
    toOption: customerOption,
    searchFields: SEARCH_FIELDS,
    gridProps,
  };
  const serverPicker: LookupPicker<number, Customer> = {
    load,
    pageSize: 25,
    columns: customerColumns,
    toOption: customerOption,
    gridProps,
  };
  const clientLog = useLookupLog("Lookup (picker, rows)");
  const serverLog = useLookupLog("Lookup (picker, server)");
  const severalLog = useLookupLog("Lookup (picker, multiple)");
  const reporter = useEventReporter("Lookup (picker)");

  return (
    <DemoSection
      title="Picker"
      description="Press F4 in a lookup, or its button, to choose from a grid. Search, then double-click a row, press Enter on it, or select it and choose. Ctrl+Enter chooses from anywhere in the dialog; Escape cancels."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Slow server (800 ms)"
          checked={slow}
          onChange={setSlow}
        />
        <Toggle
          label="Toolbar, sorting and column menus (gridProps)"
          checked={gridTools}
          onChange={setGridTools}
        />
      </div>
      <Form
        aria-label="Picker order"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="One value">
          <DemoField label="Rows in the page (C-0001 to C-0120)">
            <Lookup
              {...clientLog}
              options={LOCAL_OPTIONS}
              picker={clientPicker}
              defaultValue={7}
              descriptions={DESCRIPTIONS}
              onPickerOpenChange={(change) => {
                reporter("onPickerOpenChange")({
                  value: change.open,
                  source: change.reason,
                });
              }}
            />
          </DemoField>
          <DemoField label="From a server, 25 a page">
            <Lookup
              {...serverLog}
              options={LOCAL_OPTIONS}
              picker={serverPicker}
              defaultValue={87}
              descriptions={DESCRIPTIONS}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Several values">
          <DemoField
            label="Copy to (up to 5)"
            description="Tick rows, or remove a chosen one from the strip under the grid."
            className="sm:col-span-2"
          >
            <Lookup
              {...severalLog}
              multiple
              options={LOCAL_OPTIONS}
              picker={clientPicker}
              defaultValue={[3, 12]}
              maxCount={5}
              clearable
            />
          </DemoField>
        </DemoGroup>
      </Form>
    </DemoSection>
  );
}

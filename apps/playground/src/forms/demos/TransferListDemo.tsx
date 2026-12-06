import { useState } from "react";
import {
  TransferList,
  type ChoiceOption,
  type TransferListProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `TransferList` reporting its events, with the move each change made, under `component`. */
function LoggedTransferList({
  component,
  ...props
}: TransferListProps<string> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <TransferList<string>
      onFocus={reporter("onFocus")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={(event) => {
        reporter(`onChange (${event.moved ?? "mixed"})`)(event);
      }}
      onValidate={reporter("onValidate")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      {...props}
    />
  );
}

/** The permissions a role can hold, grouped by area. */
const PERMISSIONS: readonly ChoiceOption<string>[] = [
  ["orders.read", "View orders", "Orders"],
  ["orders.write", "Create and edit orders", "Orders"],
  ["orders.refund", "Refund orders", "Orders"],
  ["orders.export", "Export orders", "Orders"],
  ["customers.read", "View customers", "Customers"],
  ["customers.write", "Edit customers", "Customers"],
  ["customers.delete", "Delete customers", "Customers"],
  ["products.read", "View products", "Catalogue"],
  ["products.write", "Edit products and prices", "Catalogue"],
  ["inventory.adjust", "Adjust stock", "Catalogue"],
  ["reports.read", "View reports", "Reports"],
  ["reports.schedule", "Schedule reports", "Reports"],
  ["users.read", "View users", "Administration"],
  ["users.invite", "Invite users", "Administration"],
  ["roles.manage", "Manage roles", "Administration"],
  ["billing.manage", "Manage billing", "Administration"],
  ["audit.read", "View the audit log", "Administration"],
].map(([value = "", label = "", group = ""]) => ({
  value,
  label,
  group,
  description: value,
  disabled: value === "billing.manage",
}));

const COLUMNS: readonly ChoiceOption<string>[] = [
  "Order number",
  "Customer",
  "Date",
  "Status",
  "Total",
  "Currency",
  "Sales rep",
  "Region",
].map((label) => ({ value: label.toLowerCase().replace(" ", "-"), label }));

/**
 * `TransferList` in every state: the permissions of a role with search,
 * groups, ordering and a disabled permission, the columns of a report
 * limited to five, and the required, error, stacked and display states.
 * The page controls apply as everywhere, `readOnly` and `disabled`
 * included.
 */
export function TransferListDemo() {
  const [searchable, setSearchable] = useState(true);
  const [orderable, setOrderable] = useState(true);

  return (
    <DemoSection
      title="TransferList"
      description="Two lists: Space, a click or Shift ticks, Enter or a double click moves the ticked options (or the focused one) across, the buttons move the ticked or all shown. With ordering, Alt+↑/↓, the up and down buttons or a mouse drag set the chosen order."
    >
      <div className="flex flex-col gap-8">
        <div className="flex max-w-3xl flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Searchable"
              checked={searchable}
              onChange={setSearchable}
            />
            <Toggle
              label="Orderable"
              checked={orderable}
              onChange={setOrderable}
            />
          </div>
          <DemoField
            label="Permissions"
            description="Billing stays with the account owner."
          >
            <LoggedTransferList
              component="TransferList"
              name="permissions"
              options={PERMISSIONS}
              defaultValue={["orders.read", "customers.read", "reports.read"]}
              searchable={searchable}
              orderable={orderable}
              availableLabel="Available permissions"
              chosenLabel="Granted permissions"
              placeholder="Search permissions"
              height="16rem"
            />
          </DemoField>
        </div>
        <DemoGroup title="States">
          <DemoField label="Report columns" description="Up to five, in order.">
            <LoggedTransferList
              component="TransferList: Columns"
              options={COLUMNS}
              orderable
              maxCount={5}
              defaultValue={["order-number", "customer", "total"]}
              height="10rem"
            />
          </DemoField>
          <DemoField label="Reviewers" required>
            <LoggedTransferList
              component="TransferList: Reviewers"
              options={COLUMNS.slice(0, 4)}
              minCount={2}
              message={{ text: "Choose two reviewers.", severity: "error" }}
              height="8rem"
            />
          </DemoField>
          <DemoField label="Permissions (display)" mode="display">
            <LoggedTransferList
              component="TransferList: Display"
              options={PERMISSIONS}
              defaultValue={["orders.read", "orders.write"]}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

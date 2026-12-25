import { defineColumnsFromRows } from "@gridkitjs/core";
import { pdfWriter } from "@gridkitjs/export-pdf";
import { Checkbox, Field, Form, TextInput } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupOption,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import { DataGrid } from "@gridkitjs/react";
import { ReactHookFormOrder } from "./ReactHookFormOrder";
import { TanStackFormOrder } from "./TanStackFormOrder";

interface Order {
  id: number;
  customer: string;
  amount: number;
}

interface Customer {
  id: number;
  code: string;
  name: string;
}

const orders: Order[] = [
  { id: 1, customer: "Alpha", amount: 1250.5 },
  { id: 2, customer: "Beta", amount: 80 },
  { id: 3, customer: "Gamma", amount: 19.99 },
];

const columns = defineColumnsFromRows(orders);

const exportWriters = [pdfWriter<Order>({ subtitle: "All customers" })];

const customers: Customer[] = [
  { id: 1, code: "C-0001", name: "Alpha" },
  { id: 2, code: "C-0002", name: "Beta" },
];

function toOption(customer: Customer): LookupOption<number, Customer> {
  return {
    value: customer.id,
    label: customer.code,
    description: customer.name,
    data: customer,
  };
}

const picker: LookupPicker<number, Customer> = {
  rows: customers,
  toOption,
  columns: [
    { field: "code", label: "Code" },
    { field: "name", label: "Name" },
  ],
};

export function App() {
  return (
    <>
      <DataGrid
        columns={columns}
        dataSource={orders}
        label="Orders"
        paginated
        toolbar={{ items: ["search", "spacer", "export"] }}
        exportWriters={exportWriters}
      />
      <Form
        aria-label="Customer"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <Field label="Name" required>
          <TextInput name="name" />
        </Field>
        <Field label="Customer">
          <Lookup
            name="customer"
            options={customers.map(toOption)}
            descriptions={[{ id: "description", label: "Name" }]}
            picker={picker}
          />
        </Field>
        <Checkbox name="newsletter" label="Send me the newsletter" />
        <button type="submit">Save</button>
      </Form>
      <ReactHookFormOrder />
      <TanStackFormOrder />
    </>
  );
}

import { Checkbox, Field, Form, TextInput } from "@gridkitjs/forms";
import type { ColumnDefinition } from "@gridkitjs/react";
import { DataGrid } from "@gridkitjs/react";
import { LookupDemo } from "./LookupDemo";

interface Order {
  id: number;
  customer: string;
  status: string;
}

const orders: Order[] = [
  { id: 1, customer: "Alpha", status: "Shipped" },
  { id: 2, customer: "Beta", status: "Pending" },
  { id: 3, customer: "Gamma", status: "Shipped" },
];

const columns: ColumnDefinition<Order>[] = [
  { field: "customer", header: "Customer" },
  { field: "status", header: "Status" },
];

// A server component rendering the grid and a form directly, with no
// client-only wrapper: each package's own "use client" banner has to be
// enough, and the first render has to work on the server. Nothing passes a
// function, which a server component cannot hand to a client one.
export default function Page() {
  return (
    <main>
      <DataGrid
        columns={columns}
        dataSource={orders}
        label="Orders"
        groupBy={[{ columnId: "status" }]}
        paginated
      />
      <Form aria-label="Customer">
        <Field label="Name" required>
          <TextInput name="name" defaultValue="Alpha" />
        </Field>
        <LookupDemo />
        <Checkbox name="newsletter" label="Send me the newsletter" />
        <button type="submit">Save</button>
      </Form>
    </main>
  );
}

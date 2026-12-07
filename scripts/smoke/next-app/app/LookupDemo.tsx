"use client";

import { Field } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupOption,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";

interface Customer {
  id: number;
  code: string;
  name: string;
}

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
    { field: "code", header: "Code" },
    { field: "name", header: "Name" },
  ],
};

// A lookup's picker, like a source, carries functions, which a server component
// cannot pass to a client one, so the lookup sits in a client component of
// the app's own. Its first render still happens on the server.
export function LookupDemo() {
  return (
    <Field label="Customer">
      <Lookup
        name="customer"
        options={customers.map(toOption)}
        defaultValue={1}
        descriptions={[{ id: "description", label: "Name" }]}
        picker={picker}
      />
    </Field>
  );
}

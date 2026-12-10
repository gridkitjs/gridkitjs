import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import {
  DateInput,
  Form,
  FormLayout,
  MessageSummary,
  NumberInput,
  Select,
  Switch,
  TextInput,
} from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  useFormWarnings,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";
import {
  orderSchema,
  overCreditLimit,
  STARTING_ORDER,
  WAREHOUSES,
  type Order,
} from "./order";

interface Submission {
  readonly order: Order;
  readonly warnings: readonly string[];
}

export default function App() {
  const [submitted, setSubmitted] = useState<Submission | null>(null);
  const form = useForm({
    defaultValues: STARTING_ORDER,
    validators: { onChange: orderSchema },
    onSubmit: async ({ value }) => {
      // A warning never blocks the submit: read them, and save anyway.
      const found = await warnings.store.check();
      setSubmitted({
        // TanStack Form hands over the values as they are, not the
        // schema's output, so parse them once more for the output type.
        order: orderSchema.parse(value),
        warnings: found.flatMap((field) =>
          field.messages.map((message) => message.text),
        ),
      });
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const warnings = useFormWarnings(form);

  const customer = useFormsField({ form, name: "customer" });
  const quantity = useFormsField({ form, name: "quantity" });
  const price = useFormsField({ form, name: "price", warn: [overCreditLimit] });
  const delivery = useFormsField({ form, name: "delivery" });
  const warehouse = useFormsField({ form, name: "warehouse" });
  const urgent = useFormsField({ form, name: "urgent" });

  return (
    <main>
      <h1>Order with TanStack Form</h1>
      <p>
        Save the empty form: the first field with an error takes focus. A
        quantity of 10 at a price of 150 warns that the order passes the credit
        limit, and still saves.
      </p>
      <Form
        noValidate
        aria-label="Order"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <MessageSummary />
        <FormLayout columns={2}>
          <TextInput label="Customer" {...customer.props} />
          <NumberInput label="Quantity" min={1} {...quantity.props} />
          <NumberInput label="Price" currency="EUR" min={0} {...price.props} />
          <DateInput label="Delivery" {...delivery.props} />
          <Select label="Warehouse" options={WAREHOUSES} {...warehouse.props} />
          <Switch label="Urgent" {...urgent.props} />
        </FormLayout>
        <div className="actions">
          <button type="submit">Save</button>
          <button
            type="button"
            onClick={() => {
              form.reset();
              setSubmitted(null);
            }}
          >
            Reset
          </button>
        </div>
      </Form>
      <h2>Submitted</h2>
      <pre aria-label="Submitted order">
        {submitted === null
          ? "Nothing yet"
          : JSON.stringify(submitted, null, 2)}
      </pre>
    </main>
  );
}

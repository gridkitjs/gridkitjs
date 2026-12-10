import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
  useFormWarnings,
  useFormsController,
  withInputErrors,
} from "@gridkitjs/forms-react-hook-form";
import {
  orderSchema,
  overCreditLimit,
  STARTING_ORDER,
  WAREHOUSES,
  type Order,
  type OrderInput,
} from "./order";

interface Submission {
  readonly order: Order;
  readonly warnings: readonly string[];
}

export default function App() {
  const [submitted, setSubmitted] = useState<Submission | null>(null);
  const { control, handleSubmit, reset } = useForm<OrderInput, unknown, Order>({
    defaultValues: STARTING_ORDER,
    // react-hook-form runs no field rules beside a resolver, so
    // withInputErrors adds each input's own errors (text it cannot read,
    // `min`) to the schema's.
    resolver: withInputErrors(zodResolver(orderSchema)),
  });
  const warnings = useFormWarnings(control);

  const customer = useFormsController({ control, name: "customer" });
  const quantity = useFormsController({ control, name: "quantity" });
  const price = useFormsController({
    control,
    name: "price",
    warn: [overCreditLimit],
  });
  const delivery = useFormsController({ control, name: "delivery" });
  const warehouse = useFormsController({ control, name: "warehouse" });
  const urgent = useFormsController({ control, name: "urgent" });

  return (
    <main>
      <h1>Order with react-hook-form</h1>
      <p>
        Save the empty form: the first field with an error takes focus. A
        quantity of 10 at a price of 150 warns that the order passes the credit
        limit, and still saves.
      </p>
      <Form
        noValidate
        aria-label="Order"
        onSubmit={(event) => {
          void handleSubmit(async (order) => {
            // A warning never blocks the submit: read them, and save anyway.
            const found = await warnings.store.check();
            setSubmitted({
              order,
              warnings: found.flatMap((field) =>
                field.messages.map((message) => message.text),
              ),
            });
          })(event);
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
              reset();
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

import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { Form, MessageSummary, NumberInput, TextInput } from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";

const orderSchema = z.object({
  customer: z
    .string()
    .nullable()
    .pipe(z.string({ error: "Enter a customer" })),
  quantity: z
    .number()
    .nullable()
    .pipe(z.number({ error: "Enter a quantity" }).max(1000, "At most 1000")),
});

type OrderInput = z.input<typeof orderSchema>;
type Order = z.output<typeof orderSchema>;

const startingOrder: OrderInput = { customer: null, quantity: null };

export function App() {
  const [saved, setSaved] = useState<Order | null>(null);
  const form = useForm({
    defaultValues: startingOrder,
    validators: { onChange: orderSchema },
    onSubmit: ({ value }) => {
      setSaved(orderSchema.parse(value));
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const customer = useFormsField({ form, name: "customer" });
  const quantity = useFormsField({ form, name: "quantity" });

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <MessageSummary />
      <TextInput label="Customer" {...customer.props} />
      <NumberInput label="Quantity" min={1} {...quantity.props} />
      <button type="submit">Save</button>
      <output>{saved === null ? "" : JSON.stringify(saved)}</output>
    </Form>
  );
}

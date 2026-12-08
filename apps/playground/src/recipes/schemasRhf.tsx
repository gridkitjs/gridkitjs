import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, MessageSummary, NumberInput, TextInput } from "@gridkitjs/forms";
import {
  useFormsController,
  withInputErrors,
} from "@gridkitjs/forms-react-hook-form";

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

export function App() {
  const [saved, setSaved] = useState<Order | null>(null);
  const { control, handleSubmit } = useForm<OrderInput, unknown, Order>({
    defaultValues: { customer: null, quantity: null },
    resolver: withInputErrors(zodResolver(orderSchema)),
  });
  const customer = useFormsController({ control, name: "customer" });
  const quantity = useFormsController({ control, name: "quantity" });

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        void handleSubmit(setSaved)(event);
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

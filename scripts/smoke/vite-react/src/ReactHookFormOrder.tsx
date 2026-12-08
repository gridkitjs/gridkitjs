import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Form, NumberInput } from "@gridkitjs/forms";
import {
  useFormsController,
  useFormWarnings,
  withInputErrors,
} from "@gridkitjs/forms-react-hook-form";

const orderSchema = z.object({
  quantity: z
    .number()
    .nullable()
    .pipe(z.number({ error: "Enter a quantity" })),
});

type OrderInput = z.input<typeof orderSchema>;
type Order = z.output<typeof orderSchema>;

export function ReactHookFormOrder() {
  const { control, handleSubmit } = useForm<OrderInput, unknown, Order>({
    defaultValues: { quantity: null },
    resolver: withInputErrors(zodResolver(orderSchema)),
  });
  const warnings = useFormWarnings(control);
  const quantity = useFormsController({
    control,
    name: "quantity",
    warn: [(value) => (value !== null && value > 100 ? "A large order" : null)],
  });

  return (
    <Form
      noValidate
      aria-label="Order with react-hook-form"
      onSubmit={(event) => {
        void handleSubmit(async () => {
          await warnings.store.check();
        })(event);
      }}
    >
      <NumberInput label="Quantity" min={1} {...quantity.props} />
      <button type="submit">Save</button>
    </Form>
  );
}

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Form, MessageSummary, NumberInput, TextInput } from "@gridkitjs/forms";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";

interface Order {
  readonly customer: string | null;
  readonly quantity: number | null;
}

type SaveResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly fields: {
        readonly name: keyof Order;
        readonly message: string;
      }[];
      readonly form: string | null;
    };

// A stand-in for a server that checks the stock and the customer's account.
async function saveOrder(order: Order): Promise<SaveResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (order.quantity !== null && order.quantity > 12) {
    return {
      ok: false,
      fields: [{ name: "quantity", message: "Only 12 left in stock" }],
      form: null,
    };
  }
  if (order.customer === "Closed Ltd") {
    return {
      ok: false,
      fields: [],
      form: "The customer's account is closed",
    };
  }
  return { ok: true };
}

export function App() {
  const [saved, setSaved] = useState(false);
  const { control, handleSubmit, setError, formState } = useForm<Order>({
    defaultValues: { customer: null, quantity: null },
  });
  const customer = useFormsController({
    control,
    name: "customer",
    rules: { required: "Enter a customer" },
  });
  const quantity = useFormsController({ control, name: "quantity" });

  async function save(order: Order) {
    const result = await saveOrder(order);
    if (result.ok) {
      setSaved(true);
      return;
    }
    result.fields.forEach(({ name, message }, index) => {
      setError(name, { type: "server", message }, { shouldFocus: index === 0 });
    });
    if (result.form !== null) {
      setError("root.server", { type: "server", message: result.form });
    }
  }

  const formError = formState.errors.root?.server?.message;

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        setSaved(false);
        void handleSubmit(save)(event);
      }}
    >
      {formError !== undefined && <p role="alert">{formError}</p>}
      <MessageSummary />
      <TextInput label="Customer" {...customer.props} />
      <NumberInput label="Quantity" min={1} {...quantity.props} />
      <button type="submit" disabled={formState.isSubmitting}>
        Save
      </button>
      <output>{saved ? "Saved" : ""}</output>
    </Form>
  );
}

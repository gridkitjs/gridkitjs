import { useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import { Form, MessageSummary, NumberInput, TextInput } from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";

interface Order {
  readonly customer: string | null;
  readonly quantity: number | null;
}

type SaveResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly fields: Partial<Record<keyof Order, string>>;
      readonly form: string | null;
    };

// A stand-in for a server that checks the stock and the customer's account.
async function saveOrder(order: Order): Promise<SaveResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (order.quantity !== null && order.quantity > 12) {
    return {
      ok: false,
      fields: { quantity: "Only 12 left in stock" },
      form: null,
    };
  }
  if (order.customer === "Closed Ltd") {
    return { ok: false, fields: {}, form: "The customer's account is closed" };
  }
  return { ok: true };
}

const startingOrder: Order = { customer: null, quantity: null };

export function App() {
  const [saved, setSaved] = useState(false);
  const form = useForm({
    defaultValues: startingOrder,
    validators: {
      // The server's answer is the submit's last validation.
      onSubmitAsync: async ({ value }) => {
        const result = await saveOrder(value);
        return result.ok
          ? undefined
          : { form: result.form ?? undefined, fields: result.fields };
      },
    },
    onSubmit: () => {
      setSaved(true);
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const customer = useFormsField({
    form,
    name: "customer",
    validators: {
      onChange: ({ value }) =>
        value === null ? "Enter a customer" : undefined,
    },
  });
  const quantity = useFormsField({ form, name: "quantity" });
  const formError = useSelector(
    form.store,
    (state): unknown => state.errorMap.onSubmit,
  );
  const submitting = useSelector(form.store, (state) => state.isSubmitting);

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(false);
        void form.handleSubmit();
      }}
    >
      {typeof formError === "string" && <p role="alert">{formError}</p>}
      <MessageSummary />
      <TextInput label="Customer" {...customer.props} />
      <NumberInput label="Quantity" min={1} {...quantity.props} />
      <button type="submit" disabled={submitting}>
        Save
      </button>
      <output>{saved ? "Saved" : ""}</output>
    </Form>
  );
}

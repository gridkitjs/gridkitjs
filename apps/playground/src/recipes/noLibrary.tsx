import { startTransition, useActionState } from "react";
import {
  AmountInput,
  DateRangeInput,
  Form,
  MessageSummary,
  TextInput,
} from "@gridkitjs/forms";

interface Order {
  readonly customer: string;
  readonly from: string;
  readonly to: string;
  readonly amount: string;
  readonly currency: string;
}

interface SaveState {
  readonly saved: Order | null;
  readonly errors: { readonly customer?: string; readonly price?: string };
}

const nothingSaved: SaveState = { saved: null, errors: {} };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// A stand-in for a server action that checks the order and saves it.
async function saveOrder(
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const order: Order = {
    customer: text(formData, "customer"),
    from: text(formData, "period.start"),
    to: text(formData, "period.end"),
    amount: text(formData, "price.amount"),
    currency: text(formData, "price.currency"),
  };
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (Number(order.amount) > 10000) {
    return {
      saved: null,
      errors: { price: "Orders over 10000 need approval" },
    };
  }
  return { saved: order, errors: {} };
}

export function App() {
  const [state, saveAction, pending] = useActionState(saveOrder, nothingSaved);

  return (
    <Form
      aria-label="Order"
      onSubmit={(event) => {
        // Not `action`: React resets a form after its action, which would
        // empty the fields the server refused.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => {
          saveAction(formData);
        });
      }}
    >
      <MessageSummary />
      <TextInput
        label="Customer"
        name="customer"
        required
        message={state.errors.customer}
      />
      <DateRangeInput label="Period" name="period" />
      <AmountInput
        label="Price"
        name="price"
        currency="EUR"
        required
        message={state.errors.price}
      />
      <button type="submit" disabled={pending}>
        Save
      </button>
      <output>{state.saved === null ? "" : JSON.stringify(state.saved)}</output>
    </Form>
  );
}

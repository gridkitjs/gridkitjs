import { useForm, useSelector } from "@tanstack/react-form";
import { AmountInput, Form, NumberInput, type Amount } from "@gridkitjs/forms";
import { useFormsField } from "@gridkitjs/forms-tanstack-form";
import { multiplyDecimals } from "./multiplyDecimals";

interface Line {
  readonly quantity: string | null;
  readonly price: Amount<"decimal"> | null;
}

const startingLine: Line = { quantity: "1", price: null };

export function App() {
  const form = useForm({ defaultValues: startingLine });
  const quantity = useFormsField({ form, name: "quantity" });
  const price = useFormsField({ form, name: "price" });
  const quantityValue = useSelector(
    form.store,
    (state) => state.values.quantity,
  );
  const priceValue = useSelector(form.store, (state) => state.values.price);
  const total: Amount<"decimal"> | null =
    quantityValue === null || priceValue === null
      ? null
      : {
          amount: multiplyDecimals(quantityValue, priceValue.amount),
          currency: priceValue.currency,
        };

  return (
    <Form
      noValidate
      aria-label="Line"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <NumberInput
        label="Quantity"
        valueType="decimal"
        min={0}
        {...quantity.props}
      />
      <AmountInput
        label="Price"
        valueType="decimal"
        currency="EUR"
        {...price.props}
      />
      <AmountInput
        label="Total"
        valueType="decimal"
        currency="EUR"
        mode="display"
        value={total}
      />
      <button type="submit">Save</button>
    </Form>
  );
}

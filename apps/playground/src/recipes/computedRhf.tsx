import { useForm, useWatch } from "react-hook-form";
import { AmountInput, Form, NumberInput, type Amount } from "@gridkitjs/forms";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";
import { multiplyDecimals } from "./multiplyDecimals";

interface Line {
  readonly quantity: string | null;
  readonly price: Amount<"decimal"> | null;
}

export function App() {
  const { control, handleSubmit } = useForm<Line>({
    defaultValues: { quantity: "1", price: null },
  });
  const quantity = useFormsController({ control, name: "quantity" });
  const price = useFormsController({ control, name: "price" });
  const [quantityValue, priceValue] = useWatch({
    control,
    name: ["quantity", "price"],
  });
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
        void handleSubmit(() => undefined)(event);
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

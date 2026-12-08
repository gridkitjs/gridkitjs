import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { Form, NumberInput, Select } from "@gridkitjs/forms";
import { FormsField, focusFirstInvalid } from "@gridkitjs/forms-tanstack-form";

interface Line {
  readonly product: string | null;
  readonly quantity: number | null;
}

interface Order {
  readonly lines: Line[];
}

const products = [
  { value: "bolt", label: "Bolt" },
  { value: "nut", label: "Nut" },
  { value: "washer", label: "Washer" },
];

const emptyLine: Line = { product: null, quantity: null };

const startingOrder: Order = { lines: [emptyLine] };

export function App() {
  const [saved, setSaved] = useState<Order | null>(null);
  const form = useForm({
    defaultValues: startingOrder,
    onSubmit: ({ value }) => {
      setSaved(value);
    },
    onSubmitInvalid: focusFirstInvalid,
  });

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="lines" mode="array">
        {(lines) => (
          <>
            {lines.state.value.map((_, index) => {
              const position = String(index + 1);
              return (
                <fieldset key={index} aria-label={`Line ${position}`}>
                  <FormsField
                    form={form}
                    name={
                      `lines[${String(index)}].product` as `lines[${number}].product`
                    }
                    validators={{
                      onChange: ({ value }) =>
                        value === null ? "Choose a product" : undefined,
                    }}
                  >
                    {({ props }) => (
                      <Select
                        label={`Product ${position}`}
                        options={products}
                        {...props}
                      />
                    )}
                  </FormsField>
                  <FormsField
                    form={form}
                    name={
                      `lines[${String(index)}].quantity` as `lines[${number}].quantity`
                    }
                    validators={{
                      onChange: ({ value }) =>
                        value === null ? "Enter a quantity" : undefined,
                    }}
                  >
                    {({ props }) => (
                      <NumberInput
                        label={`Quantity ${position}`}
                        min={1}
                        {...props}
                      />
                    )}
                  </FormsField>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => {
                      lines.moveValue(index, index - 1);
                    }}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      lines.removeValue(index);
                    }}
                  >
                    Remove
                  </button>
                </fieldset>
              );
            })}
            <button
              type="button"
              onClick={() => {
                lines.pushValue(emptyLine);
              }}
            >
              Add a line
            </button>
          </>
        )}
      </form.Field>
      <button type="submit">Save</button>
      <output>{saved === null ? "" : JSON.stringify(saved.lines)}</output>
    </Form>
  );
}

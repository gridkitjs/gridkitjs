import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Form, NumberInput, Select } from "@gridkitjs/forms";
import { FormsController } from "@gridkitjs/forms-react-hook-form";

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

export function App() {
  const [saved, setSaved] = useState<Order | null>(null);
  const { control, handleSubmit } = useForm<Order>({
    defaultValues: { lines: [emptyLine] },
  });
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "lines",
  });

  return (
    <Form
      noValidate
      aria-label="Order"
      onSubmit={(event) => {
        void handleSubmit(setSaved)(event);
      }}
    >
      {fields.map((line, index) => {
        const position = String(index + 1);
        return (
          <fieldset key={line.id} aria-label={`Line ${position}`}>
            <FormsController
              control={control}
              name={
                `lines.${String(index)}.product` as `lines.${number}.product`
              }
              rules={{ required: "Choose a product" }}
              render={({ props }) => (
                <Select
                  label={`Product ${position}`}
                  options={products}
                  {...props}
                />
              )}
            />
            <FormsController
              control={control}
              name={
                `lines.${String(index)}.quantity` as `lines.${number}.quantity`
              }
              rules={{ required: "Enter a quantity" }}
              render={({ props }) => (
                <NumberInput
                  label={`Quantity ${position}`}
                  min={1}
                  {...props}
                />
              )}
            />
            <button
              type="button"
              disabled={index === 0}
              onClick={() => {
                move(index, index - 1);
              }}
            >
              Move up
            </button>
            <button
              type="button"
              onClick={() => {
                remove(index);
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
          append(emptyLine);
        }}
      >
        Add a line
      </button>
      <button type="submit">Save</button>
      <output>{saved === null ? "" : JSON.stringify(saved.lines)}</output>
    </Form>
  );
}

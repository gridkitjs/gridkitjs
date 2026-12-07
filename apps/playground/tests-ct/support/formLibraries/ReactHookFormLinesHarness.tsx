import { Form, NumberInput, TextInput } from "@gridkitjs/forms";
import {
  FormsController,
  withInputErrors,
} from "@gridkitjs/forms-react-hook-form";
import { useState } from "react";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";

interface Line {
  readonly product: string | null;
  readonly quantity: number | null;
}

interface Lines {
  readonly lines: Line[];
}

export interface ReactHookFormLinesHarnessProps {
  /** Validates through a resolver that accepts anything, wrapped in `withInputErrors`. */
  readonly resolver?: boolean;
}

const acceptAll: Resolver<Lines> = (values) => ({ values, errors: {} });

/**
 * Two order lines of a `useFieldArray`, each a product and a quantity
 * bound with `FormsController`, labelled "Product 1", "Quantity 1" and
 * so on. "Save" writes the submitted lines to "Submitted".
 */
export default function ReactHookFormLinesHarness({
  resolver = false,
}: ReactHookFormLinesHarnessProps) {
  const { control, handleSubmit } = useForm<Lines>({
    defaultValues: {
      lines: [
        { product: null, quantity: null },
        { product: null, quantity: null },
      ],
    },
    ...(resolver ? { resolver: withInputErrors(acceptAll) } : {}),
  });
  const { fields } = useFieldArray({ control, name: "lines" });
  const [submitted, setSubmitted] = useState("");

  return (
    <div>
      <Form
        noValidate
        aria-label="Lines"
        onSubmit={(event) => {
          void handleSubmit((values) => {
            setSubmitted(JSON.stringify(values.lines));
          })(event);
        }}
      >
        {fields.map((line, index) => (
          <div key={line.id}>
            <FormsController
              control={control}
              name={
                `lines.${String(index)}.product` as `lines.${number}.product`
              }
              render={({ props }) => (
                <TextInput label={`Product ${String(index + 1)}`} {...props} />
              )}
            />
            <FormsController
              control={control}
              name={
                `lines.${String(index)}.quantity` as `lines.${number}.quantity`
              }
              render={({ props }) => (
                <NumberInput
                  label={`Quantity ${String(index + 1)}`}
                  {...props}
                />
              )}
            />
          </div>
        ))}
        <button type="submit">Save</button>
      </Form>
      <output role="status" aria-label="Submitted">
        {submitted}
      </output>
    </div>
  );
}

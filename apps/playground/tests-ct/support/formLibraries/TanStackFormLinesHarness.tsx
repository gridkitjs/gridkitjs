import { Form, NumberInput, TextInput } from "@gridkitjs/forms";
import { FormsField, focusFirstInvalid } from "@gridkitjs/forms-tanstack-form";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";

interface Line {
  readonly product: string | null;
  readonly quantity: number | null;
}

const EMPTY_LINE: Line = { product: null, quantity: null };

/**
 * Order lines of a TanStack Form array field, each a product and a
 * quantity bound with `FormsField`, labelled "Product 1", "Quantity 1" and
 * so on, with `focusFirstInvalid` as `onSubmitInvalid`. "Add line" pushes
 * an empty line; "Save" writes the submitted lines to "Submitted".
 */
export default function TanStackFormLinesHarness() {
  const [submitted, setSubmitted] = useState("");
  const form = useForm({
    defaultValues: { lines: [EMPTY_LINE, EMPTY_LINE] as Line[] },
    onSubmit: ({ value }) => {
      setSubmitted(JSON.stringify(value.lines));
    },
    onSubmitInvalid: focusFirstInvalid,
  });

  return (
    <div>
      <Form
        noValidate
        aria-label="Lines"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="lines" mode="array">
          {(lines) => (
            <>
              {lines.state.value.map((_, index) => (
                // TanStack Form names a line by its index, so its fields
                // are keyed the same way.
                <div key={index}>
                  <FormsField
                    form={form}
                    name={
                      `lines[${String(index)}].product` as `lines[${number}].product`
                    }
                  >
                    {({ props }) => (
                      <TextInput
                        label={`Product ${String(index + 1)}`}
                        {...props}
                      />
                    )}
                  </FormsField>
                  <FormsField
                    form={form}
                    name={
                      `lines[${String(index)}].quantity` as `lines[${number}].quantity`
                    }
                  >
                    {({ props }) => (
                      <NumberInput
                        label={`Quantity ${String(index + 1)}`}
                        {...props}
                      />
                    )}
                  </FormsField>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  lines.pushValue(EMPTY_LINE);
                }}
              >
                Add line
              </button>
            </>
          )}
        </form.Field>
        <button type="submit">Save</button>
      </Form>
      <output role="status" aria-label="Submitted">
        {submitted}
      </output>
    </div>
  );
}

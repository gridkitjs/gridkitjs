import { useState } from "react";
import {
  Form,
  FormLayout,
  MessageSummary,
  NumberInput,
  Select,
} from "@gridkitjs/forms";
import { FormsField, focusFirstInvalid } from "@gridkitjs/forms-tanstack-form";
import { useForm } from "@tanstack/react-form";
import { DemoSection } from "../forms/DemoSection";
import { useEventReporter } from "../forms/eventLog";

const COMPONENT = "field arrays";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent disabled:opacity-50";

const PRODUCTS = [
  { value: "bolt", label: "Bolt" },
  { value: "nut", label: "Nut" },
  { value: "washer", label: "Washer" },
];

interface Line {
  readonly product: string | null;
  readonly quantity: number | null;
}

interface Lines {
  readonly lines: Line[];
}

const EMPTY_LINE: Line = { product: null, quantity: null };

const STARTING_LINES: Lines = { lines: [EMPTY_LINE] };

/** A line field's validator asking for a value, with `text` as its error. */
function required(text: string) {
  return {
    onChange: ({ value }: { readonly value: unknown }) =>
      value === null ? text : undefined,
  };
}

/**
 * The field arrays recipe: order lines in a TanStack Form array field, a
 * product and a quantity per line bound with `FormsField`, each line moved
 * up or removed by its own buttons and a line added below. Save logs the
 * lines it submits, or focuses the first field with an error.
 */
export function FieldArraysDemo() {
  const report = useEventReporter(COMPONENT);
  const [submitted, setSubmitted] = useState<Lines | null>(null);
  const form = useForm({
    defaultValues: STARTING_LINES,
    onSubmit: ({ value }) => {
      setSubmitted(value);
      report("submitted")({ value });
    },
    onSubmitInvalid: focusFirstInvalid,
  });

  return (
    <DemoSection
      title="Recipe: field arrays"
      description="Add lines, move them and remove them: each line's inputs stay bound to their line. Save with a line left empty: the first field with an error takes focus."
    >
      <Form
        noValidate
        aria-label="Order lines"
        className="max-w-4xl"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <MessageSummary title="Problems with the order lines" />
        <form.Field name="lines" mode="array">
          {(lines) => (
            <div className="flex flex-col gap-4">
              {lines.state.value.map((_, index) => {
                const position = String(index + 1);
                return (
                  // TanStack Form names a line by its index, so its fields
                  // are keyed the same way.
                  <fieldset key={index} aria-label={`Line ${position}`}>
                    <FormLayout columns={2}>
                      <FormsField
                        form={form}
                        name={
                          `lines[${String(index)}].product` as `lines[${number}].product`
                        }
                        validators={required("Choose a product")}
                      >
                        {({ props }) => (
                          <Select
                            label={`Product ${position}`}
                            options={PRODUCTS}
                            {...props}
                          />
                        )}
                      </FormsField>
                      <FormsField
                        form={form}
                        name={
                          `lines[${String(index)}].quantity` as `lines[${number}].quantity`
                        }
                        validators={required("Enter a quantity")}
                      >
                        {({ props }) => (
                          <NumberInput
                            label={`Quantity ${position}`}
                            min={1}
                            {...props}
                          />
                        )}
                      </FormsField>
                    </FormLayout>
                    <div className="mt-2 flex gap-3">
                      <button
                        type="button"
                        className={BUTTON_CLASS}
                        disabled={index === 0}
                        onClick={() => {
                          lines.moveValue(index, index - 1);
                        }}
                      >
                        Move up
                      </button>
                      <button
                        type="button"
                        className={BUTTON_CLASS}
                        onClick={() => {
                          lines.removeValue(index);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </fieldset>
                );
              })}
              <div>
                <button
                  type="button"
                  className={BUTTON_CLASS}
                  onClick={() => {
                    lines.pushValue(EMPTY_LINE);
                  }}
                >
                  Add a line
                </button>
              </div>
            </div>
          )}
        </form.Field>
        <div className="mt-5 flex gap-3">
          <button type="submit" className={BUTTON_CLASS}>
            Save
          </button>
        </div>
      </Form>
      <h3 className="mt-5 text-sm font-semibold text-gridkit-fg-muted">
        Submitted
      </h3>
      <output
        aria-label="Submitted lines"
        className="mt-1 block font-mono text-xs whitespace-pre-wrap"
      >
        {submitted === null
          ? "Nothing yet"
          : JSON.stringify(submitted.lines, null, 2)}
      </output>
    </DemoSection>
  );
}

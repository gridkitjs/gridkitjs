import { useState } from "react";
import {
  Form,
  FormLayout,
  MessageSummary,
  NumberInput,
  TextInput,
} from "@gridkitjs/forms";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";
import { useForm } from "react-hook-form";
import { DemoSection } from "../forms/DemoSection";
import { useEventReporter } from "../forms/eventLog";

const COMPONENT = "server errors";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent disabled:opacity-50";

/** What the stand-in server has in stock. */
const STOCK = 12;

/** The customer whose account the stand-in server refuses. */
const CLOSED_CUSTOMER = "Closed Ltd";

interface ServerOrder {
  readonly customer: string | null;
  readonly quantity: number | null;
}

type SaveResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly fields: readonly {
        readonly name: keyof ServerOrder;
        readonly message: string;
      }[];
      readonly form: string | null;
    };

/**
 * A stand-in for a server that answers after 400 ms: it refuses a quantity
 * over the stock on its field, and a closed customer's account for the
 * whole order.
 */
async function saveOrder(order: ServerOrder): Promise<SaveResult> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (order.quantity !== null && order.quantity > STOCK) {
    return {
      ok: false,
      fields: [
        { name: "quantity", message: `Only ${String(STOCK)} left in stock` },
      ],
      form: null,
    };
  }
  if (order.customer === CLOSED_CUSTOMER) {
    return {
      ok: false,
      fields: [],
      form: "The customer's account is closed",
    };
  }
  return { ok: true };
}

/**
 * The server errors recipe: an order bound to react-hook-form whose Save
 * sends it to a stand-in server. The server's field errors go on their
 * fields through `setError`, the first focused, and show in the summary;
 * its error for the whole order goes under `root.server`, shown above the
 * form. Each answer goes to the log.
 */
export function ServerErrorsDemo() {
  const report = useEventReporter(COMPONENT);
  const [saved, setSaved] = useState<ServerOrder | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<ServerOrder>({
    defaultValues: { customer: null, quantity: null },
  });
  const customer = useFormsController({
    control,
    name: "customer",
    rules: { required: "Enter a customer" },
  });
  const quantity = useFormsController({
    control,
    name: "quantity",
    rules: { required: "Enter a quantity" },
  });

  async function save(order: ServerOrder) {
    const result = await saveOrder(order);
    if (result.ok) {
      setSaved(order);
      report("saved")({ value: order });
      return;
    }
    report("refused by the server")({
      text: [
        ...result.fields.map(({ name, message }) => `${name}: ${message}`),
        ...(result.form === null ? [] : [result.form]),
      ].join("; "),
    });
    result.fields.forEach(({ name, message }, index) => {
      setError(name, { type: "server", message }, { shouldFocus: index === 0 });
    });
    if (result.form !== null) {
      setError("root.server", { type: "server", message: result.form });
    }
  }

  const formError = formState.errors.root?.server?.message;

  return (
    <DemoSection
      title="Recipe: server errors"
      description={`Save a quantity over ${String(STOCK)}: the server refuses it on Quantity, which takes focus, and the summary lists it. Save with the customer "${CLOSED_CUSTOMER}": the server refuses the whole order, shown above the form.`}
    >
      <Form
        noValidate
        aria-label="Order sent to a server"
        className="max-w-4xl"
        onSubmit={(event) => {
          setSaved(null);
          void handleSubmit(save)(event);
        }}
      >
        {formError !== undefined && (
          <p role="alert" className="mb-3 text-sm font-semibold">
            {formError}
          </p>
        )}
        <MessageSummary title="Problems with the order sent to a server" />
        <FormLayout columns={2}>
          <TextInput label="Customer" {...customer.props} />
          <NumberInput label="Quantity" min={1} {...quantity.props} />
        </FormLayout>
        <div className="mt-5 flex gap-3">
          <button
            type="submit"
            className={BUTTON_CLASS}
            disabled={formState.isSubmitting}
          >
            Save
          </button>
        </div>
      </Form>
      <h3 className="mt-5 text-sm font-semibold text-gridkit-fg-muted">
        Saved
      </h3>
      <output
        aria-label="Saved order"
        className="mt-1 block font-mono text-xs whitespace-pre-wrap"
      >
        {saved === null ? "Nothing yet" : JSON.stringify(saved, null, 2)}
      </output>
    </DemoSection>
  );
}

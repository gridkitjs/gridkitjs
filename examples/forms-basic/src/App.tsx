import { startTransition, useActionState, useState } from "react";
import {
  Checkbox,
  commonDatePresets,
  DateRangeInput,
  Field,
  Form,
  FormLayout,
  FormsProvider,
  NumberInput,
  Select,
  Switch,
  TextInput,
} from "@gridkitjs/forms";

const LOCALES = [
  { value: "en-US", label: "English (US)" },
  { value: "de-DE", label: "Deutsch" },
  { value: "fr-FR", label: "Français" },
];

const CATEGORIES = [
  { value: "travel", label: "Travel" },
  { value: "meals", label: "Meals" },
  { value: "equipment", label: "Equipment" },
  { value: "training", label: "Training" },
];

type Entries = readonly (readonly [string, string])[];

// A stand-in for a server action: it answers with the fields it received.
async function submitClaim(
  _previous: Entries,
  formData: FormData,
): Promise<Entries> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return [...formData].map(([name, value]) => [
    name,
    typeof value === "string" ? value : value.name,
  ]);
}

export default function App() {
  const [locale, setLocale] = useState("en-US");
  const [submitted, submitAction, pending] = useActionState(submitClaim, []);

  return (
    <FormsProvider locale={locale}>
      <main>
        <h1>Expense claim</h1>
        <div className="toolbar">
          <Select
            label="Locale"
            options={LOCALES}
            value={locale}
            onChange={(event) => {
              setLocale(event.value ?? "en-US");
            }}
          />
        </div>
        <Form
          aria-label="Expense claim"
          onSubmit={(event) => {
            // Not `action`: React resets a form after its action runs, which
            // would empty every field once the claim is sent.
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            startTransition(() => {
              submitAction(formData);
            });
          }}
        >
          <FormLayout columns={2}>
            <Field label="Employee" required>
              <TextInput name="employee" autoComplete="name" />
            </Field>
            <Field label="Email" description="Where the receipt is sent">
              <TextInput name="email" inputMode="email" autoComplete="email" />
            </Field>
            <NumberInput
              label="Amount"
              name="amount"
              currency="EUR"
              min={0}
              required
            />
            <NumberInput
              label="Distance driven (km)"
              name="distance"
              min={0}
              maximumFractionDigits={1}
            />
            <DateRangeInput
              label="Period"
              name="period"
              presets={commonDatePresets}
            />
            <Select
              label="Category"
              name="category"
              options={CATEGORIES}
              required
            />
            <Checkbox name="receipts" label="Receipts attached" />
            <Switch name="advance" label="Pay with the next salary" />
          </FormLayout>
          <div className="actions">
            <button type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send claim"}
            </button>
          </div>
        </Form>
        <section className="submitted" aria-label="Submitted form data">
          <h2>FormData</h2>
          {submitted.length === 0 ? (
            <p>Send the claim to see what the form posts.</p>
          ) : (
            <table>
              <tbody>
                {submitted.map(([name, value], index) => (
                  <tr key={`${name}-${String(index)}`}>
                    <td>{name}</td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </FormsProvider>
  );
}

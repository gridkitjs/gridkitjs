import {
  Form,
  NumberInput,
  type UpdateOn,
  type WarnOn,
  type WarningRule,
} from "@gridkitjs/forms";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useFakeField, useFakeForm, type FakeForm } from "./fakeLibrary";
import { describeWarnings } from "./describeWarnings";

export interface BoundWarningsHarnessProps {
  readonly warnOn?: WarnOn;
  readonly updateOn?: UpdateOn;
  /** The library's starting amount. */
  readonly defaultAmount?: number | null;
}

/** "Over the credit limit" above the form's Limit, read from the library's values. */
const overLimit: WarningRule<number, Record<string, unknown>> = (
  value,
  { values },
) =>
  value !== null && typeof values.limit === "number" && value > values.limit
    ? "Over the credit limit"
    : null;

interface FieldProps {
  readonly form: FakeForm;
  readonly warnOn: WarnOn | undefined;
  readonly updateOn: UpdateOn | undefined;
}

function LimitField({ form }: FieldProps) {
  return (
    <NumberInput label="Limit" {...useFakeField<number>(form, "limit", {})} />
  );
}

function AmountField({ form, warnOn, updateOn }: FieldProps) {
  return (
    <NumberInput
      label="Amount"
      {...useFakeField<number>(form, "amount", {
        warn: [overLimit],
        warnOn,
        updateOn,
      })}
    />
  );
}

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * "Limit" (100 to start) and "Amount" bound to a fake form library, inside
 * a `Form` with `noValidate`; "Amount" warns above the limit. "Save" runs
 * the library's submit, which writes the values to "Submitted" and what
 * the form's store `check()` found to "Checked". "Reset" resets the
 * library, "Remove amount" takes the Amount field out of the page, and
 * "Listed" is the store's `list()` as it changes.
 */
export default function BoundWarningsHarness({
  warnOn,
  updateOn,
  defaultAmount = null,
}: BoundWarningsHarnessProps) {
  const form = useFakeForm({ limit: 100, amount: defaultAmount });
  const [showAmount, setShowAmount] = useState(true);
  const [submitted, setSubmitted] = useState("");
  const [checked, setChecked] = useState("");
  const listed = useSyncExternalStore(
    form.warnings.subscribe,
    form.warnings.list,
  );
  const fieldProps = { form, warnOn, updateOn };

  return (
    <div>
      <Form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          form.submit((values) => {
            setSubmitted(JSON.stringify(values));
            void form.warnings.check().then((found) => {
              setChecked(describeWarnings(found));
            });
          });
        }}
      >
        <LimitField {...fieldProps} />
        {showAmount && <AmountField {...fieldProps} />}
        <button type="submit">Save</button>
      </Form>
      <button
        type="button"
        onClick={() => {
          form.reset();
        }}
      >
        Reset
      </button>
      <button
        type="button"
        onClick={() => {
          setShowAmount(false);
        }}
      >
        Remove amount
      </button>
      <Status name="Submitted">{submitted}</Status>
      <Status name="Checked">{checked}</Status>
      <Status name="Listed">{describeWarnings(listed)}</Status>
    </div>
  );
}

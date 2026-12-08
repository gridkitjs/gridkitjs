import {
  Form,
  MessageSummary,
  NumberInput,
  type WarnOn,
} from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  useFormWarnings,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";
import { useForm } from "@tanstack/react-form";
import { useState, type ReactNode } from "react";
import { describeWarnings } from "./describeWarnings";

interface Limits {
  readonly limit: number | null;
  readonly amount: number | null;
}

export interface TanStackFormWarningsHarnessProps {
  readonly warnOn?: WarnOn;
  /** The form's starting amount. */
  readonly defaultAmount?: number | null;
}

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * "Limit" (100 to start) and "Amount" bound to TanStack Form, inside a
 * `Form` with `noValidate` and a `MessageSummary`. "Amount" warns above
 * the limit, read from the form's values, and its library validator
 * refuses more than 1000. "Save" runs `handleSubmit`, whose `onSubmit`
 * writes the values to "Submitted" and what `store.check()` found to
 * "Checked". "Reset" calls `form.reset()`; "Listed" is `useFormWarnings`'
 * `list`.
 */
export default function TanStackFormWarningsHarness({
  warnOn,
  defaultAmount = null,
}: TanStackFormWarningsHarnessProps) {
  const [submitted, setSubmitted] = useState("");
  const [checked, setChecked] = useState("");
  const defaultValues: Limits = { limit: 100, amount: defaultAmount };
  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      setSubmitted(JSON.stringify(value));
      setChecked(describeWarnings(await warnings.store.check()));
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const warnings = useFormWarnings(form);

  const limit = useFormsField({ form, name: "limit" });
  const amount = useFormsField({
    form,
    name: "amount",
    validators: {
      onChange: ({ value }) =>
        value !== null && value > 1000 ? "At most 1000" : undefined,
    },
    warn: [
      (value, { values }) =>
        value !== null && values.limit !== null && value > values.limit
          ? "Over the credit limit"
          : null,
    ],
    warnOn,
  });

  return (
    <div>
      <Form
        noValidate
        aria-label="Limits"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <MessageSummary />
        <NumberInput label="Limit" {...limit.props} />
        <NumberInput label="Amount" {...amount.props} />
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
      <Status name="Submitted">{submitted}</Status>
      <Status name="Checked">{checked}</Status>
      <Status name="Listed">{describeWarnings(warnings.list)}</Status>
    </div>
  );
}

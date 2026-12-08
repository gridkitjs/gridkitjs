import {
  Form,
  MessageSummary,
  NumberInput,
  type WarnOn,
} from "@gridkitjs/forms";
import {
  useFormWarnings,
  useFormsController,
} from "@gridkitjs/forms-react-hook-form";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { describeWarnings } from "./describeWarnings";

interface Limits {
  readonly limit: number | null;
  readonly amount: number | null;
}

export interface ReactHookFormWarningsHarnessProps {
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
 * "Limit" (100 to start) and "Amount" bound to react-hook-form, inside a
 * `Form` with `noValidate` and a `MessageSummary`. "Amount" warns above
 * the limit, read from the form's values, and its library rule refuses
 * more than 1000. "Save" runs `handleSubmit`, whose handler writes the
 * values to "Submitted" and what `store.check()` found to "Checked".
 * "Reset" calls `reset()`; "Listed" is `useFormWarnings`' `list`.
 */
export default function ReactHookFormWarningsHarness({
  warnOn,
  defaultAmount = null,
}: ReactHookFormWarningsHarnessProps) {
  const { control, handleSubmit, reset } = useForm<Limits>({
    defaultValues: { limit: 100, amount: defaultAmount },
  });
  const warnings = useFormWarnings(control);
  const [submitted, setSubmitted] = useState("");
  const [checked, setChecked] = useState("");

  const limit = useFormsController({ control, name: "limit" });
  const amount = useFormsController({
    control,
    name: "amount",
    rules: { max: { value: 1000, message: "At most 1000" } },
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
          void handleSubmit(async (values) => {
            setSubmitted(JSON.stringify(values));
            setChecked(describeWarnings(await warnings.store.check()));
          })(event);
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
          reset();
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

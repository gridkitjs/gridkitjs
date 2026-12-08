import {
  NumberInput,
  TextInput,
  useFieldWarnings,
  useWarnings,
  type WarnOn,
  type WarningRule,
} from "@gridkitjs/forms";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { describeWarnings } from "./describeWarnings";

export interface WarningsHarnessProps {
  readonly warnOn?: WarnOn;
  /** The amount the form starts with. */
  readonly defaultAmount?: number | null;
}

/** "Over the credit limit" above 100. */
const overLimit: WarningRule<number> = (value) =>
  value !== null && value > 100 ? "Over the credit limit" : null;

/** "Urgent notes go first", after 100 ms, for a note saying "urgent". */
const urgentNote: WarningRule<string> = (value, { signal }) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(value === "urgent" ? "Urgent notes go first" : null);
    }, 100);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
    });
  });

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * A plain `<form>` with no form library: "Amount" warns above 100 and
 * "Note" warns, after a delay, when it says "urgent". "Save" submits the
 * form, which writes the values to "Submitted" and what `store.check()`
 * found to "Checked". "Reset" sets the values back to the defaults and
 * "Push" sets the amount to 500 from elsewhere. "Listed" is the store's
 * `list()` as it changes.
 */
export default function WarningsHarness({
  warnOn,
  defaultAmount = null,
}: WarningsHarnessProps) {
  const store = useWarnings();
  const [amount, setAmount] = useState(defaultAmount);
  const [note, setNote] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState("");
  const [checked, setChecked] = useState("");
  const listed = useSyncExternalStore(store.subscribe, store.list);

  const amountWarnings = useFieldWarnings<number>({
    store,
    name: "amount",
    rules: [overLimit],
    warnOn,
    value: amount,
    onChange: (event) => {
      setAmount(event.value);
    },
  });
  const noteWarnings = useFieldWarnings<string>({
    store,
    name: "note",
    rules: [urgentNote],
    warnOn,
    value: note,
    onChange: (event) => {
      setNote(event.value);
    },
  });

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify({ amount, note }));
          void store.check().then((found) => {
            setChecked(describeWarnings(found));
          });
        }}
      >
        <NumberInput label="Amount" value={amount} {...amountWarnings} />
        <TextInput label="Note" value={note} {...noteWarnings} />
        <button type="submit">Save</button>
      </form>
      <button
        type="button"
        onClick={() => {
          setAmount(defaultAmount);
          setNote(null);
        }}
      >
        Reset
      </button>
      <button
        type="button"
        onClick={() => {
          setAmount(500);
        }}
      >
        Push
      </button>
      <Status name="Submitted">{submitted}</Status>
      <Status name="Checked">{checked}</Status>
      <Status name="Listed">{describeWarnings(listed)}</Status>
    </div>
  );
}

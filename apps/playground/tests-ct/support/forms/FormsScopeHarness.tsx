import { useState } from "react";
import { createPortal } from "react-dom";
import {
  Form,
  FormsProvider,
  MessageSummary,
  TextInput,
} from "@gridkitjs/forms";
import { FormsScope } from "@gridkitjs/forms/renderer";

export interface FormsScopeHarnessProps {
  /** Draws "Filter" inside a `FormsScope`; without one, it is the form's. */
  readonly scoped?: boolean;
  /** The form's `readOnly`. */
  readonly readOnly?: boolean;
  /** The scope's `embedded`. */
  readonly embedded?: boolean;
}

/**
 * A compact `FormsProvider` around a `Form` with labels at the start and
 * "(optional)" marks, holding "Name" and, portalled into the body as a
 * grid's menu is, a required "Filter". Each submit the form lets through
 * counts in the "Submitted" output.
 */
export default function FormsScopeHarness({
  scoped = true,
  readOnly = false,
  embedded = false,
}: FormsScopeHarnessProps) {
  const [submitted, setSubmitted] = useState(0);
  const filter = <TextInput label="Filter" required />;
  return (
    <FormsProvider density="compact">
      <Form
        aria-label="Order"
        readOnly={readOnly}
        labelPosition="start"
        necessityIndicator="optional"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted((count) => count + 1);
        }}
      >
        <MessageSummary />
        <TextInput label="Name" defaultValue="Ada" />
        <button type="submit">Save</button>
        {createPortal(
          <div role="dialog" aria-label="Menu">
            {scoped ? (
              <FormsScope embedded={embedded}>{filter}</FormsScope>
            ) : (
              filter
            )}
          </div>,
          document.body,
        )}
      </Form>
      <output aria-label="Submitted">{submitted}</output>
    </FormsProvider>
  );
}

import { useState } from "react";
import { minLengthRule } from "@gridkitjs/forms-core";
import { Field, Form, TextInput, type ShowMessages } from "@gridkitjs/forms";

export interface MessageTimingHarnessProps {
  /** The form's `showMessages`. */
  readonly showMessages?: ShowMessages;
  /** The field's own, laid over the form's. */
  readonly fieldShowMessages?: ShowMessages;
  /** The app's `message` on the field. */
  readonly message?: string;
}

const atLeastThree = minLengthRule(3);

/**
 * A `Form` holding a required "Name" `TextInput` in a `Field`, which needs
 * three characters, then a "Next" field to tab to and a "Send" button.
 * "Sent" counts the submits the form lets through.
 */
export default function MessageTimingHarness({
  showMessages,
  fieldShowMessages,
  message,
}: MessageTimingHarnessProps) {
  const [sent, setSent] = useState(0);
  return (
    <div>
      <Form
        aria-label="Sign up"
        showMessages={showMessages}
        onSubmit={(event) => {
          event.preventDefault();
          setSent((count) => count + 1);
        }}
      >
        <Field
          label="Name"
          required
          showMessages={fieldShowMessages}
          message={message}
        >
          <TextInput validate={atLeastThree} />
        </Field>
        <label>
          Next <input />
        </label>
        <button type="submit">Send</button>
      </Form>
      <output aria-label="Sent">{sent}</output>
    </div>
  );
}

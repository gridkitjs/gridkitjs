import { useState } from "react";
import {
  Field,
  TagInput,
  TextInput,
  type ChoiceOption,
  type FieldMode,
  type InvalidTags,
  type ShowMessages,
} from "@gridkitjs/forms";
import { emailRule } from "@gridkitjs/forms-core";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus } from "./SelectHarness";

export interface TagInputHarnessProps {
  /** Each tag must be an e-mail address. */
  readonly emails?: boolean;
  readonly invalidTags?: InvalidTags;
  /** Colleagues' addresses suggested as they are typed. */
  readonly suggestions?: boolean;
  readonly separators?: readonly string[];
  readonly allowDuplicates?: boolean;
  readonly maxCount?: number;
  readonly addOnBlur?: boolean;
  readonly clearable?: boolean;
  readonly defaultValue?: readonly string[] | null;
  readonly required?: boolean;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly showMessages?: ShowMessages;
}

export const COLLEAGUES: readonly ChoiceOption<string>[] = [
  "ana@example.com",
  "ben@example.com",
  "bea@example.com",
  "carl@example.com",
].map((label) => ({ value: label, label }));

const EMAIL = [emailRule()];

/**
 * A `TagInput` of recipients in a `Field` labelled "To", inside a `<form>`
 * between a "Before" and an "After" field. Every handler call is logged
 * in order in the "Events" list with the tags `added`, `removed` and
 * `invalid` and the `pending` text; a submit writes the form's `FormData`
 * to "submitted", and "Reset" resets the form. "Clear events" sits above
 * the form and takes no focus.
 */
export default function TagInputHarness({
  emails = false,
  invalidTags,
  suggestions = false,
  separators,
  allowDuplicates,
  maxCount,
  addOnBlur,
  clearable,
  defaultValue = null,
  required,
  mode,
  readOnly,
  showMessages,
}: TagInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");

  return (
    <div>
      <p data-testid="submitted">{submitted}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <TextInput label="Paste from" />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field label="To" required={required}>
          <TagInput
            name="to"
            options={suggestions ? COLLEAGUES : undefined}
            validateTag={emails ? EMAIL : undefined}
            invalidTags={invalidTags}
            separators={separators}
            allowDuplicates={allowDuplicates}
            maxCount={maxCount}
            addOnBlur={addOnBlur}
            clearable={clearable}
            defaultValue={defaultValue}
            mode={mode}
            readOnly={readOnly}
            showMessages={showMessages}
            onFocus={record("onFocus")}
            onBeforeChange={record("onBeforeChange")}
            onChange={record("onChange")}
            onValidate={record("onValidate")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
            onQueryChange={(event) => {
              record("onQueryChange")({
                value: event.query,
                previousValue: event.previousQuery,
                text: event.query,
                source: event.source,
                nativeEvent: event.nativeEvent,
              });
            }}
          />
        </Field>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
        <button type="reset" onMouseDown={keepFocus}>
          Reset
        </button>
      </form>
      <EventList events={events} />
    </div>
  );
}

import { useRef, useState } from "react";
import {
  Checkbox,
  DateInput,
  NumberInput,
  TextInput,
  type InputHandle,
} from "@gridkitjs/forms";
import { typeIntoInput } from "@gridkitjs/forms/renderer";
import { EventList, useEventRecorder } from "./EventLog";

export interface TypeIntoInputHarnessProps {
  /**
   * The input: a text input holding "Ada", a German amount in euros with
   * fixed decimals holding 12.5, a date holding 14 March 2026, or a
   * checkbox.
   */
  readonly input: "text" | "amount" | "date" | "checkbox";
  /** What "Type" types. */
  readonly text: string;
  /** "Type" selects the text input's whole text first, as a key on a selected field would replace it. */
  readonly selectFirst?: boolean;
}

/**
 * One input with its handle, labelled "Field", and a "Type" button that
 * types `text` into it with `typeIntoInput`, without taking focus, and
 * shows what it returned in "Took". The input's `onBeforeInput`, `onInput`
 * and `onChange` are logged in "Events".
 */
export default function TypeIntoInputHarness({
  input,
  text,
  selectFirst = false,
}: TypeIntoInputHarnessProps) {
  const handle = useRef<InputHandle<unknown>>(null);
  const keep = (instance: InputHandle<unknown> | null) => {
    handle.current = instance;
  };
  const [took, setTook] = useState<boolean | null>(null);
  const { events, record } = useEventRecorder();
  const handlers = {
    "aria-label": "Field",
    onBeforeInput: record("onBeforeInput"),
    onInput: record("onInput"),
    onChange: record("onChange"),
  };

  function type() {
    const current = handle.current;
    if (current === null) {
      return;
    }
    const { element } = current;
    if (selectFirst && element instanceof HTMLInputElement) {
      element.focus();
      element.select();
    }
    setTook(typeIntoInput(current, text));
  }

  return (
    <div>
      {input === "text" && (
        <TextInput {...handlers} defaultValue="Ada" handleRef={keep} />
      )}
      {input === "amount" && (
        <NumberInput
          {...handlers}
          locale="de-DE"
          currency="EUR"
          defaultValue={12.5}
          handleRef={keep}
        />
      )}
      {input === "date" && (
        <DateInput
          {...handlers}
          locale="en-US"
          defaultValue="2026-03-14"
          handleRef={keep}
        />
      )}
      {input === "checkbox" && <Checkbox {...handlers} handleRef={keep} />}
      <button
        type="button"
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onClick={type}
      >
        Type
      </button>
      <output aria-label="Took">{took === null ? "" : String(took)}</output>
      <EventList events={events} />
    </div>
  );
}

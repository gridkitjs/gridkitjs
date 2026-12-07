import { useEffect, useRef, useState } from "react";
import { Field, Form, Select, TextInput } from "@gridkitjs/forms";
import {
  LookupBase,
  type LookupBaseHandle,
  type LookupBasePicker,
  type LookupPickerSlot,
} from "@gridkitjs/forms/renderer";
import type { LookupOption } from "@gridkitjs/forms-core";
import {
  customerOption,
  customers,
  type Customer,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus } from "./SelectHarness";

type Option = LookupOption<number, Customer>;

export interface LookupPickerHarnessProps {
  /** Several values, as chips. */
  readonly multiple?: boolean;
  readonly defaultValue?: number | null;
  /** With several values. */
  readonly maxCount?: number;
  /** A search area of the harness's own, with a status `Select`, in place of the search fields. */
  readonly customSearch?: boolean;
  /** Two search fields, Code and Name, in place of the default one. */
  readonly twoFields?: boolean;
  /** The content hands the dialog no handle, so ↓ falls back to its first focusable row. */
  readonly noHandle?: boolean;
}

const OPTIONS: readonly Option[] = customers.slice(0, 8).map(customerOption);

/**
 * What the dialog's content would be: one button per customer, pressed
 * while chosen. A click selects it (toggles it with several values), a
 * double-click chooses it. It shows the search it is given and how many
 * times the search was run now.
 */
function PickerRows({
  slot,
  noHandle,
}: {
  readonly slot: LookupPickerSlot<number, Customer, undefined>;
  readonly noHandle: boolean;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const { setHandle } = slot;
  useEffect(() => {
    if (noHandle) {
      return undefined;
    }
    setHandle({
      focusFirst: () => {
        first.current?.focus();
      },
    });
    return () => {
      setHandle(null);
    };
  }, [setHandle, noHandle]);
  return (
    <div aria-labelledby={slot.labelId} role="group">
      <output data-testid="picker-search">{JSON.stringify(slot.search)}</output>
      <output data-testid="picker-submits">{slot.searchSubmits}</output>
      {OPTIONS.map((option, index) => (
        <button
          key={option.value}
          ref={index === 0 ? first : undefined}
          type="button"
          aria-pressed={slot.keys.includes(option.value)}
          onClick={() => {
            slot.select([option], slot.multiple ? "toggle" : "replace");
          }}
          onDoubleClick={(event) => {
            slot.choose([option], event.nativeEvent);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A `LookupBase` of customers with a picker, in a `Field` labelled
 * "Customer" inside a `Form` between a "Before" and an "After" field. The
 * dialog's content is a stand-in for the grid (`PickerRows`). Every
 * handler call is logged in order in the "Events" list,
 * `onPickerOpenChange` as its reason then `open` or `close`. "Open
 * picker" (through the handle) and "Disable" sit above the form and
 * take no focus.
 */
export default function LookupPickerHarness({
  multiple = false,
  defaultValue = null,
  maxCount,
  customSearch = false,
  twoFields = false,
  noHandle = false,
}: LookupPickerHarnessProps) {
  const { events, record } = useEventRecorder();
  const [disabled, setDisabled] = useState(false);
  const handle = useRef<LookupBaseHandle<number>>(null);
  const multiHandle = useRef<LookupBaseHandle<readonly number[]>>(null);
  const picker: LookupBasePicker<number, Customer, undefined> = {
    searchFields: twoFields
      ? [
          { id: "code", label: "Code" },
          { id: "name", label: "Name", placeholder: "Any name" },
        ]
      : undefined,
    renderSearch: customSearch
      ? (search) => (
          <>
            <TextInput
              label="Anything"
              value={search.values.text ?? ""}
              onInput={(event) => {
                search.set("text", event.text);
              }}
            />
            <Select<string>
              label="Status"
              options={[
                { value: "active", label: "Active" },
                { value: "closed", label: "Closed" },
              ]}
            />
          </>
        )
      : undefined,
    renderContent: (slot) => <PickerRows slot={slot} noHandle={noHandle} />,
  };
  const shared = {
    options: OPTIONS,
    picker,
    disabled,
    onFocus: record("onFocus"),
    onChange: record("onChange"),
    onCommit: record("onCommit"),
    onBlur: record("onBlur"),
  };
  return (
    <div>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          (multiple ? multiHandle : handle).current?.openPicker();
        }}
      >
        Open picker
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          setDisabled(true);
        }}
      >
        Disable
      </button>
      <Form aria-label="Order">
        <TextInput label="Before" />
        <Field label="Customer">
          {multiple ? (
            <LookupBase<number, Customer>
              {...shared}
              multiple
              name="customer"
              maxCount={maxCount}
              defaultValue={defaultValue === null ? null : [defaultValue]}
              handleRef={multiHandle}
              onPickerOpenChange={(change) => {
                logOpenChange(record, change);
              }}
            />
          ) : (
            <LookupBase<number, Customer>
              {...shared}
              name="customer"
              defaultValue={defaultValue}
              handleRef={handle}
              onPickerOpenChange={(change) => {
                logOpenChange(record, change);
              }}
            />
          )}
        </Field>
        <TextInput label="After" />
      </Form>
      <EventList events={events} />
    </div>
  );
}

function logOpenChange(
  record: ReturnType<typeof useEventRecorder>["record"],
  change: { readonly open: boolean; readonly reason: string },
): void {
  record("onPickerOpenChange")({
    value: change.open,
    text: "",
    source: change.reason,
    trigger: change.open ? "open" : "close",
    nativeEvent: null,
  });
}

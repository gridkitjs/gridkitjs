import { useRef } from "react";
import { Field, Form, TextInput } from "@gridkitjs/forms";
import {
  Lookup,
  type CreateEvent,
  type LookupDescription,
  type LookupOption,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import {
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";

export interface LookupActionsHarnessProps {
  /**
   * An `onCreate` making a customer whose code is the text, upper-cased:
   * at once, after 300 ms, refusing with `null` at once, or failing after
   * 300 ms.
   */
  readonly create?: "now" | "later" | "refuse" | "fail";
  /** A picker over the first 40 customers, with Code and Name search fields. */
  readonly picker?: boolean;
  readonly multiple?: boolean;
  /**
   * Opens the chosen customer: by `onOpenRecord` (`"callback"`), by a link
   * to `#customer-<code>` (`"href"`), or by the link with an
   * `onOpenRecord` that keeps it from being followed (`"both"`).
   */
  readonly openRecord?: "callback" | "href" | "both";
  /** The value's key. */
  readonly value?: number;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
}

const LOCAL_ROWS = customers.slice(0, 40);
const OPTIONS = LOCAL_ROWS.map(customerOption);
const CREATE_DELAY = 300;

const DESCRIPTIONS: readonly LookupDescription<number, Customer>[] = [
  { id: "description", label: "Name" },
];

const PICKER: LookupPicker<number, Customer> = {
  columns: customerColumns,
  toOption: customerOption,
  rows: LOCAL_ROWS,
  searchFields: [
    { id: "code", label: "Code" },
    { id: "name", label: "Name" },
  ],
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * A `Lookup` of the first 40 customers in a `Field` labelled "Customer"
 * inside a `Form` between a "Before" and an "After" field. Every handler
 * call is logged in order in the "Events" list: `onCreate` with the text
 * it was given, `onOpenRecord` with the key as its value and the record's
 * code as its text.
 */
export default function LookupActionsHarness({
  create,
  picker = false,
  multiple = false,
  openRecord,
  value,
  readOnly,
  disabled,
}: LookupActionsHarnessProps) {
  const { events, record } = useEventRecorder();
  const created = useRef(0);

  function newCustomer(text: string): LookupOption<number, Customer> {
    created.current += 1;
    const id = 900 + created.current;
    const code = text === "" ? `N-${String(id)}` : text.toUpperCase();
    return customerOption({
      id,
      code,
      name: `New customer ${String(created.current)}`,
      city: "Skopje",
      vat: "",
    });
  }

  const onCreate =
    create === undefined
      ? undefined
      : (event: CreateEvent<Event>) => {
          record("onCreate")({
            value: event.text,
            text: event.text,
            nativeEvent: event.nativeEvent,
          });
          if (create === "now") {
            return newCustomer(event.text);
          }
          if (create === "refuse") {
            return null;
          }
          return wait(CREATE_DELAY).then(() => {
            if (create === "fail") {
              throw new Error("Could not create");
            }
            return newCustomer(event.text);
          });
        };

  const shared = {
    name: "customer",
    options: OPTIONS,
    picker: picker ? PICKER : undefined,
    onCreate,
    readOnly,
    disabled,
    onChange: record("onChange"),
    onCommit: record("onCommit"),
    onPickerOpenChange: (change: {
      readonly open: boolean;
      readonly reason: string;
    }) => {
      record("onPickerOpenChange")({
        value: change.open,
        text: "",
        source: change.reason,
        trigger: change.open ? "open" : "close",
        nativeEvent: null,
      });
    },
  };
  return (
    <div>
      <Form aria-label="Order">
        <TextInput label="Before" />
        <Field label="Customer">
          {multiple ? (
            <Lookup<number, Customer>
              {...shared}
              multiple
              defaultValue={value === undefined ? null : [value]}
            />
          ) : (
            <Lookup<number, Customer>
              {...shared}
              defaultValue={value ?? null}
              descriptions={DESCRIPTIONS}
              recordHref={
                openRecord === "href" || openRecord === "both"
                  ? (option) => `#customer-${option.label}`
                  : undefined
              }
              onOpenRecord={
                openRecord === "callback" || openRecord === "both"
                  ? (event) => {
                      if (openRecord === "both") {
                        event.nativeEvent.preventDefault();
                      }
                      record("onOpenRecord")({
                        value: event.option.value,
                        text: event.record?.code ?? "",
                        nativeEvent: event.nativeEvent,
                      });
                    }
                  : undefined
              }
            />
          )}
        </Field>
        <TextInput label="After" />
      </Form>
      <EventList events={events} />
    </div>
  );
}

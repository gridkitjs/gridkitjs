import { useRef, useState } from "react";
import {
  Field,
  Form,
  TextInput,
  type Density,
  type FieldMode,
  type LabelPosition,
  type ShowMessages,
} from "@gridkitjs/forms";
import {
  Lookup,
  type LookupDescription,
  type LookupDescriptionAppearance,
  type LookupHandle,
} from "@gridkitjs/forms-lookup";
import {
  createRecordSource,
  customerOption,
  customers,
  type Customer,
  type RecordSourceConfig,
} from "../../../src/lookup/records";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus, SourceControls, useRequestLog } from "./SelectHarness";

export interface LookupHarnessProps {
  /** The customers come from a server over them, logged in "Requests"; without it, the first 40 are a local list. */
  readonly source?: RecordSourceConfig;
  readonly defaultValue?: number | null;
  readonly required?: boolean;
  readonly clearable?: boolean;
  readonly showMessages?: ShowMessages;
  /** The local customer with this id is disabled. */
  readonly disabledId?: number;
  /** Name and City fields beside the code. */
  readonly descriptions?: boolean;
  /** With a source, `defaultValue`'s record is given as `valueOptions`. Default true. */
  readonly knownValue?: boolean;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly dir?: "ltr" | "rtl";
  readonly descriptionAppearance?: LookupDescriptionAppearance;
  /** The "Customer" field's density and label position. */
  readonly density?: Density;
  readonly labelPosition?: LabelPosition;
  /** A raised floating label sits above the box, as under the theme's `gridkit-forms-floating-above`. */
  readonly floatingAbove?: boolean;
}

const DESCRIPTIONS: readonly LookupDescription<number, Customer>[] = [
  { id: "description", label: "Name" },
  { id: "city", label: "City" },
];

function localOptions(disabledId: number | undefined) {
  return customers
    .slice(0, 40)
    .map(customerOption)
    .map((option) =>
      option.value === disabledId ? { ...option, disabled: true } : option,
    );
}

/**
 * A `Lookup` of customers in a `Field` labelled "Customer", inside a
 * `Form` between a "Before" and an "After" field. Every handler call is
 * logged in order in the "Events" list, the field's events with their
 * `option` and `match`, `onOpenChange` as its reason then `open` or
 * `close`, `onHighlightChange` with how the highlight moved. A submit the
 * browser allows writes the form's `FormData` to "submitted". "Open" and
 * "Clear events" sit above the form and take no focus.
 */
export default function LookupHarness({
  source,
  defaultValue = null,
  required,
  clearable,
  showMessages,
  disabledId,
  descriptions = false,
  knownValue = true,
  mode,
  readOnly,
  disabled,
  dir,
  descriptionAppearance,
  density,
  labelPosition,
  floatingAbove = false,
}: LookupHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const handle = useRef<LookupHandle<number>>(null);
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    source === undefined ? undefined : createRecordSource(source, controls),
  );
  const valueOptions = customers
    .filter((customer) => knownValue && customer.id === defaultValue)
    .map(customerOption);
  return (
    <div
      dir={dir}
      className={floatingAbove ? "gridkit-forms-floating-above" : undefined}
    >
      <p data-testid="submitted">{submitted}</p>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          handle.current?.open();
        }}
      >
        Open
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      {server !== undefined && (
        <SourceControls
          requests={requests}
          failNext={failNext}
          onReload={() => {
            handle.current?.reload();
          }}
        />
      )}
      <Form
        aria-label="Order"
        showMessages={showMessages}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field
          label="Customer"
          required={required}
          density={density}
          labelPosition={labelPosition}
        >
          <Lookup
            name="customer"
            options={
              server === undefined ? localOptions(disabledId) : undefined
            }
            source={server}
            valueOptions={server === undefined ? undefined : valueOptions}
            defaultValue={defaultValue}
            clearable={clearable}
            descriptions={descriptions ? DESCRIPTIONS : undefined}
            descriptionAppearance={descriptionAppearance}
            mode={mode}
            readOnly={readOnly}
            disabled={disabled}
            handleRef={handle}
            onFocus={record("onFocus")}
            onInput={record("onInput")}
            onChange={record("onChange")}
            onCommit={record("onCommit")}
            onBlur={record("onBlur")}
            onOpenChange={(change) => {
              record("onOpenChange")({
                value: change.open,
                text: "",
                source: change.reason,
                trigger: change.open ? "open" : "close",
                nativeEvent: null,
              });
            }}
            onHighlightChange={(event) => {
              record("onHighlightChange")({
                value: event.option?.value ?? null,
                text: event.option?.label ?? "",
                source: event.by,
                nativeEvent: null,
              });
            }}
            onLoadError={(event) => {
              record("onLoadError")({
                value: null,
                text: event.query.text,
                nativeEvent: null,
              });
            }}
          />
        </Field>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
      </Form>
      <EventList events={events} />
    </div>
  );
}

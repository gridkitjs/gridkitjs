import { useMemo, useState } from "react";
import { Form } from "@gridkitjs/forms";
import { Lookup, type LookupProps } from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { Toggle } from "../../forms/demos/TextInputDemo";
import { useEventReporter } from "../../forms/eventLog";
import {
  createRecordSource,
  customerOption,
  customers,
  type Customer,
} from "../records";

type CustomerLookupProps = LookupProps<number, Customer>;

/** A `Lookup` reporting all of its events to the log under `component`. */
function LoggedLookup(
  props: CustomerLookupProps & { readonly component: string },
) {
  const { component, onCommit, ...rest } = props;
  const reporter = useEventReporter(component);
  return (
    <Lookup
      onFocus={reporter("onFocus")}
      onInput={reporter("onInput")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={(event) => {
        reporter("onChange")({
          ...event,
          text: `${event.text} (${event.match ?? "no code read"})`,
        });
      }}
      onValidate={reporter("onValidate")}
      onBeforeCommit={reporter("onBeforeCommit")}
      onCommit={(event) => {
        reporter("onCommit")(event);
        onCommit?.(event);
      }}
      onBlur={reporter("onBlur")}
      onClear={(event) => {
        reporter("onClear")({ ...event, value: null, text: "" });
      }}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      onQueryChange={(event) => {
        reporter("onQueryChange")({
          value: event.query,
          previousValue: event.previousQuery,
          source: event.source,
          nativeEvent: event.nativeEvent,
        });
      }}
      onHighlightChange={(event) => {
        reporter("onHighlightChange")({
          value: event.option?.value ?? null,
          text: event.option?.label ?? "",
          source: event.by,
        });
      }}
      onLoadError={(event) => {
        reporter("onLoadError")({
          value: event.query.text,
          text: String(event.error),
        });
      }}
      {...rest}
    />
  );
}

const DESCRIPTIONS: CustomerLookupProps["descriptions"] = [
  { id: "description", label: "Name" },
  { id: "city", label: "City", width: "8rem" },
];

/** A switch the "Fail next request" button arms and the next request takes. */
function failureSwitch() {
  let armed = false;
  return {
    arm: () => {
      armed = true;
    },
    take: () => {
      const fail = armed;
      armed = false;
      return fail;
    },
  };
}

const CHOSEN_CUSTOMERS = customers
  .filter((customer) => customer.id === 42)
  .map(customerOption);

const LOCAL_CUSTOMERS = customers.slice(0, 40).map(customerOption);

/**
 * Customer lookups on a source that answers after a delay, with its
 * requests in the log: type a code (C-0042), part of one or of a name,
 * and leave the field or press Enter.
 */
export function CustomerLookupDemo() {
  const [slow, setSlow] = useState(false);
  const [exactCheck, setExactCheck] = useState(true);
  const [failure] = useState(failureSwitch);
  const report = useEventReporter("source");
  const source = useMemo(
    () =>
      createRecordSource(
        { delay: slow ? 600 : 150, matchCode: exactCheck },
        {
          takeFailure: failure.take,
          log: (line) => {
            report("request")({ text: line });
          },
        },
      ),
    [slow, exactCheck, failure, report],
  );
  const [customer, setCustomer] = useState<number | null>(42);

  return (
    <DemoSection
      title="Lookup"
      description="Type a customer's code, or part of a code or a name, then press Enter or Tab. An exact code resolves at once; anything else stays with an error. X-100 matches two records."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Slow source (600 ms)"
          checked={slow}
          onChange={setSlow}
        />
        <Toggle
          label="Exact code check (matchCode)"
          checked={exactCheck}
          onChange={setExactCheck}
        />
        <button
          type="button"
          className="rounded border border-gridkit-line px-2 py-1 text-sm"
          onClick={() => {
            failure.arm();
          }}
        >
          Fail next request
        </button>
      </div>
      <Form
        aria-label="Order"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="From a source">
          <DemoField label="Customer" className="sm:col-span-2">
            <LoggedLookup
              component="Lookup"
              name="customer"
              source={source}
              value={customer}
              onCommit={(event) => {
                setCustomer(event.value);
              }}
              valueOptions={CHOSEN_CUSTOMERS}
              descriptions={DESCRIPTIONS}
              columns={[
                { id: "label", header: "Code", width: "auto" },
                { id: "description", header: "Name" },
                { id: "city", header: "City", width: "7rem" },
              ]}
              clearable
              placeholder="Code"
            />
          </DemoField>
          <DemoField label="Required, no value" required>
            <LoggedLookup
              component="Lookup (required)"
              source={source}
              descriptions={[{ id: "description", label: "Name" }]}
            />
          </DemoField>
          <DemoField label="Local records (C-0001 to C-0040)">
            <LoggedLookup
              component="Lookup (local)"
              options={LOCAL_CUSTOMERS}
              defaultValue={3}
            />
          </DemoField>
        </DemoGroup>
        <div>
          <button
            type="submit"
            className="rounded border border-gridkit-line px-3 py-1 text-sm"
          >
            Submit
          </button>
        </div>
      </Form>
    </DemoSection>
  );
}

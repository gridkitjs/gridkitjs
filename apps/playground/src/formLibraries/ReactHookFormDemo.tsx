import { useState } from "react";
import {
  AmountInput,
  Checkbox,
  DateInput,
  DateRangeInput,
  Form,
  FormLayout,
  MessageSummary,
  NumberInput,
  Select,
  TextInput,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import {
  useFormWarnings,
  useFormsController,
} from "@gridkitjs/forms-react-hook-form";
import { useForm } from "react-hook-form";
import { DemoSection } from "../forms/DemoSection";
import { Toggle } from "../forms/demos/TextInputDemo";
import { usePlaygroundSettings } from "../forms/settings";
import type { Customer } from "../lookup/records";
import {
  REQUIRED_TEXT,
  STARTING_ORDER,
  TAGS,
  WAREHOUSES,
  overCreditLimit,
  useAccountSource,
  useOrderLog,
  type Order,
} from "./order";

const COMPONENT = "react-hook-form";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent";

/**
 * The order form bound to react-hook-form through `useFormsController`,
 * one field of each kind, inside `<Form noValidate>` under the page's
 * mode, marked fields, `readOnly` and `disabled`. Four fields carry the
 * library's own `required` rule, no resolver; Quantity adds the input's
 * own `min`, and Price warns, through `useFormWarnings`, when the order
 * passes the credit limit. Save runs `handleSubmit`, which reads the
 * warnings with `store.check()`, shows the values it submits and logs
 * them with any warning, or logs the fields that refused it; Reset calls
 * `reset()`. Each field's events go to the log named with its label.
 */
export function ReactHookFormDemo() {
  const { settings } = usePlaygroundSettings();
  const [commitQuantity, setCommitQuantity] = useState(false);
  const [slowServer, setSlowServer] = useState(true);
  const [submitted, setSubmitted] = useState<Order | null>(null);
  const log = useOrderLog(COMPONENT);
  const accounts = useAccountSource(`${COMPONENT}: Account`, slowServer);
  const { control, handleSubmit, reset } = useForm<Order>({
    defaultValues: STARTING_ORDER,
  });
  const warnings = useFormWarnings(control);

  const customer = useFormsController({
    control,
    name: "customer",
    rules: { required: REQUIRED_TEXT.customer },
    ...log.field("Customer"),
  });
  const quantity = useFormsController({
    control,
    name: "quantity",
    rules: { required: REQUIRED_TEXT.quantity },
    updateOn: commitQuantity ? "commit" : "change",
    ...log.field("Quantity"),
  });
  const price = useFormsController({
    control,
    name: "price",
    warn: [overCreditLimit],
    ...log.field("Price"),
  });
  const delivery = useFormsController({
    control,
    name: "delivery",
    rules: { required: REQUIRED_TEXT.delivery },
    ...log.field("Delivery"),
  });
  const period = useFormsController({
    control,
    name: "period",
    ...log.field("Period"),
  });
  const warehouse = useFormsController({
    control,
    name: "warehouse",
    ...log.field("Warehouse"),
  });
  const tags = useFormsController({
    control,
    name: "tags",
    ...log.field("Tags"),
  });
  const urgent = useFormsController({
    control,
    name: "urgent",
    ...log.field("Urgent"),
  });
  const account = useFormsController({
    control,
    name: "account",
    rules: { required: REQUIRED_TEXT.account },
    ...log.field("Account"),
  });

  return (
    <DemoSection
      title="react-hook-form"
      description="Type 12,3,4 or 0 in Quantity and save: the input's own error blocks the submit, as the library's required rules do. Type a code in Account (C-0042) and save while it is being checked: the submit is refused until the answer lands. The first field with an error takes focus. Enter a quantity of 10 and a price of 150: Price warns that the order passes the credit limit, and the warning never blocks the save."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Quantity updates on commit (updateOn)"
          checked={commitQuantity}
          onChange={setCommitQuantity}
        />
        <Toggle
          label="Slow account server (600 ms)"
          checked={slowServer}
          onChange={setSlowServer}
        />
      </div>
      <Form
        noValidate
        aria-label="Order with react-hook-form"
        className="max-w-4xl"
        mode={settings.mode}
        necessityIndicator={settings.necessityIndicator}
        readOnly={settings.readOnly}
        disabled={settings.disabled}
        onSubmit={(event) => {
          void handleSubmit(
            async (order) => {
              // A warning never blocks: read them now, and save anyway.
              const found = await warnings.store.check();
              setSubmitted(order);
              log.submitted(order);
              if (found.length > 0) {
                log.warned(found);
              }
            },
            (errors) => {
              log.refused(Object.keys(errors));
            },
          )(event);
        }}
      >
        {/* Named for its form: the page's summaries are landmarks, which
            need names of their own. */}
        <MessageSummary title="Problems with the react-hook-form order" />
        <FormLayout columns={2}>
          <TextInput label="Customer" {...customer.props} />
          <NumberInput label="Quantity" min={1} {...quantity.props} />
          <AmountInput label="Price" currency="EUR" {...price.props} />
          <DateInput label="Delivery" {...delivery.props} />
          <DateRangeInput label="Period" {...period.props} />
          <Select label="Warehouse" options={WAREHOUSES} {...warehouse.props} />
          <Select label="Tags" multiple options={TAGS} {...tags.props} />
          <Checkbox label="Urgent" {...urgent.props} />
          <Lookup<number, Customer>
            label="Account"
            source={accounts}
            placeholder="Code"
            {...account.props}
          />
        </FormLayout>
        <div className="mt-5 flex gap-3">
          <button type="submit" className={BUTTON_CLASS}>
            Save
          </button>
          <button
            type="button"
            className={BUTTON_CLASS}
            onClick={() => {
              reset();
              setSubmitted(null);
            }}
          >
            Reset
          </button>
        </div>
      </Form>
      <h3 className="mt-5 text-sm font-semibold text-gridkit-fg-muted">
        Submitted
      </h3>
      <output
        aria-label="Submitted order"
        className="mt-1 block font-mono text-xs whitespace-pre-wrap"
      >
        {submitted === null
          ? "Nothing yet"
          : JSON.stringify(submitted, null, 2)}
      </output>
    </DemoSection>
  );
}

import {
  AmountInput,
  Checkbox,
  DateInput,
  DateRangeInput,
  Form,
  FormsProvider,
  NumberInput,
  Select,
  TextInput,
  type Amount,
  type DateRangeValue,
  type PlainDate,
  type ShowMessages,
  type UpdateOn,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import {
  FormsField,
  focusFirstInvalid,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";
import { useForm, useSelector } from "@tanstack/react-form";
import { useState, type ReactNode } from "react";
import {
  createRecordSource,
  customerOption,
  customers,
  type Customer,
} from "../../../src/lookup/records";

export interface Order {
  readonly customer: string | null;
  readonly quantity: number | null;
  readonly price: Amount | null;
  readonly delivery: PlainDate | null;
  readonly period: DateRangeValue | null;
  readonly warehouse: string | null;
  readonly tags: string[];
  readonly urgent: boolean;
  readonly account: number | null;
}

/** The fields a library `required` validator can be put on. */
export type RequiredField =
  "customer" | "quantity" | "delivery" | "warehouse" | "account";

export interface TanStackFormHarnessProps {
  /** When the quantity field hands the form its value. */
  readonly updateOn?: UpdateOn;
  /** Fields with a library `onChange` validator requiring a value, "Enter a …". */
  readonly required?: readonly RequiredField[];
  /** The account lookup checks typed codes on a server answering after this many milliseconds. */
  readonly lookupDelay?: number;
  /** The form's starting values, over empty ones. */
  readonly defaultValues?: Partial<Order>;
  /** The `showMessages` of a `FormsProvider` around the form, which times the library's errors too. */
  readonly showMessages?: ShowMessages;
}

const EMPTY: Order = {
  customer: null,
  quantity: null,
  price: null,
  delivery: null,
  period: null,
  warehouse: null,
  tags: [],
  urgent: false,
  account: null,
};

const WAREHOUSES = [
  { value: "skopje", label: "Skopje" },
  { value: "bitola", label: "Bitola" },
];
const TAGS = [
  { value: "fragile", label: "Fragile" },
  { value: "gift", label: "Gift" },
];
const ACCOUNTS = customers.slice(0, 40).map(customerOption);

const REQUIRED_TEXT: Record<RequiredField, string> = {
  customer: "Enter a customer",
  quantity: "Enter a quantity",
  delivery: "Enter a delivery date",
  warehouse: "Pick a warehouse",
  account: "Enter an account",
};

/** `true` for `any` alone, which every type accepts. */
type IsAny<T> = 0 extends 1 & T ? true : false;

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * An order form bound to TanStack Form through `useFormsField` (and
 * `FormsField` for the checkbox), one field of each kind, inside
 * `<Form noValidate>`, with `focusFirstInvalid` as `onSubmitInvalid`.
 * "Save" runs `handleSubmit`, whose `onSubmit` writes the values to
 * "Submitted". "Read" writes `form.state.values` to "Values"; "Watched"
 * follows the quantity in the form's store; "Changes" counts the app's own
 * `onChange` calls on every field; "Can submit" shows `canSubmit`.
 * "Reset" calls `form.reset()`.
 */
export default function TanStackFormHarness({
  showMessages,
  ...props
}: TanStackFormHarnessProps) {
  // Above the component that calls `useFormsField`, where the binding
  // reads it: a `Form` drawn by that component is below the hook.
  return showMessages === undefined ? (
    <OrderForm {...props} />
  ) : (
    <FormsProvider showMessages={showMessages}>
      <OrderForm {...props} />
    </FormsProvider>
  );
}

function OrderForm({
  updateOn,
  required = [],
  lookupDelay,
  defaultValues,
}: Omit<TanStackFormHarnessProps, "showMessages">) {
  const [submitted, setSubmitted] = useState("");
  const [values, setValues] = useState("");
  const [changes, setChanges] = useState(0);
  const form = useForm({
    defaultValues: { ...EMPTY, ...defaultValues },
    onSubmit: ({ value }) => {
      setSubmitted(JSON.stringify(value));
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const watched = useSelector(form.store, (state) => state.values.quantity);
  const canSubmit = useSelector(form.store, (state) => state.canSubmit);
  const [server] = useState(() =>
    lookupDelay === undefined
      ? undefined
      : createRecordSource(
          { delay: lookupDelay },
          { takeFailure: () => false, log: () => undefined },
        ),
  );

  const binding = (name: keyof Order) => ({
    form,
    onChange: () => {
      setChanges((count) => count + 1);
    },
    ...(required.includes(name as RequiredField)
      ? {
          validators: {
            onChange: ({ value }: { value: unknown }) =>
              value === null || value === ""
                ? REQUIRED_TEXT[name as RequiredField]
                : undefined,
          },
        }
      : {}),
  });
  const customer = useFormsField({ ...binding("customer"), name: "customer" });
  const quantity = useFormsField({
    ...binding("quantity"),
    name: "quantity",
    updateOn,
  });
  const price = useFormsField({ ...binding("price"), name: "price" });
  const delivery = useFormsField({ ...binding("delivery"), name: "delivery" });
  const period = useFormsField({ ...binding("period"), name: "period" });
  const warehouse = useFormsField({
    ...binding("warehouse"),
    name: "warehouse",
  });
  const tags = useFormsField({ ...binding("tags"), name: "tags" });
  const account = useFormsField({ ...binding("account"), name: "account" });

  // `props.value` is inferred from the form's default values, and is not
  // `any`, which would pass the two assignments too.
  const quantityValue: number | null = quantity.props.value;
  const tagsValue: readonly string[] | null = tags.props.value;
  const quantityIsAny: IsAny<typeof quantity.props.value> = false;

  return (
    <div>
      <Form
        noValidate
        aria-label="Order"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <TextInput label="Customer" {...customer.props} />
        <NumberInput label="Quantity" min={1} {...quantity.props} />
        <AmountInput label="Price" currency="EUR" {...price.props} />
        <DateInput label="Delivery" locale="en-US" {...delivery.props} />
        <DateRangeInput label="Period" locale="en-US" {...period.props} />
        <Select label="Warehouse" options={WAREHOUSES} {...warehouse.props} />
        <Select label="Tags" multiple options={TAGS} {...tags.props} />
        <FormsField {...binding("urgent")} name="urgent">
          {({ props }) => <Checkbox label="Urgent" {...props} />}
        </FormsField>
        <Lookup<number, Customer>
          label="Account"
          options={server === undefined ? ACCOUNTS : undefined}
          source={server}
          {...account.props}
        />
        <button type="submit">Save</button>
      </Form>
      <button
        type="button"
        onClick={() => {
          setValues(JSON.stringify(form.state.values));
        }}
      >
        Read
      </button>
      <button
        type="button"
        onClick={() => {
          form.reset();
        }}
      >
        Reset
      </button>
      <Status name="Submitted">{submitted}</Status>
      <Status name="Values">{values}</Status>
      <Status name="Watched">{JSON.stringify(watched)}</Status>
      <Status name="Changes">{changes}</Status>
      <Status name="Can submit">{String(canSubmit)}</Status>
      <Status name="Inferred">
        {JSON.stringify([quantityValue, tagsValue, quantityIsAny])}
      </Status>
    </div>
  );
}

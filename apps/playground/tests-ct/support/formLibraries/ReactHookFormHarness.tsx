import {
  AmountInput,
  Checkbox,
  DateInput,
  DateRangeInput,
  Form,
  NumberInput,
  Select,
  TextInput,
  type Amount,
  type DateRangeValue,
  type PlainDate,
  type UpdateOn,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import {
  useFormsController,
  withInputErrors,
} from "@gridkitjs/forms-react-hook-form";
import { useState, type ReactNode } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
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

/** The fields a library `required` rule can be put on. */
export type RequiredField =
  "customer" | "quantity" | "delivery" | "warehouse" | "account";

export interface ReactHookFormHarnessProps {
  /**
   * A hand-written resolver refusing a quantity above 1000: wrapped in
   * `withInputErrors`, or not. Without one, the fields' rules run.
   */
  readonly resolver?: "wrapped" | "unwrapped" | undefined;
  /** When the quantity field hands the form its value. */
  readonly updateOn?: UpdateOn;
  /** Fields with a library `required` rule, "Enter a …". */
  readonly required?: readonly RequiredField[];
  /** The account lookup checks typed codes on a server answering after this many milliseconds. */
  readonly lookupDelay?: number;
  /** The form's starting values, over empty ones. */
  readonly defaultValues?: Partial<Order>;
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

const atMostThousand: Resolver<Order> = (values) =>
  values.quantity !== null && values.quantity > 1000
    ? {
        values: {},
        errors: { quantity: { type: "max", message: "At most 1000" } },
      }
    : { values, errors: {} };

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * An order form bound to react-hook-form through `useFormsController`,
 * one field of each kind, inside `<Form noValidate>`. "Save" runs
 * `handleSubmit`, which writes the values to "Submitted". "Read" writes
 * `getValues()` to "Values"; "Watched" follows `useWatch` on the quantity;
 * "Changes" counts the app's own `onChange` calls on every field. "Reset"
 * calls `reset()`.
 */
export default function ReactHookFormHarness({
  resolver,
  updateOn,
  required = [],
  lookupDelay,
  defaultValues,
}: ReactHookFormHarnessProps) {
  const { control, handleSubmit, getValues, reset } = useForm<Order>({
    defaultValues: { ...EMPTY, ...defaultValues },
    ...(resolver === undefined
      ? {}
      : {
          resolver:
            resolver === "wrapped"
              ? withInputErrors(atMostThousand)
              : atMostThousand,
        }),
  });
  const watched = useWatch({ control, name: "quantity" });
  const [submitted, setSubmitted] = useState("");
  const [values, setValues] = useState("");
  const [changes, setChanges] = useState(0);
  const [server] = useState(() =>
    lookupDelay === undefined
      ? undefined
      : createRecordSource(
          { delay: lookupDelay },
          { takeFailure: () => false, log: () => undefined },
        ),
  );

  const binding = (name: RequiredField | keyof Order) => ({
    control,
    onChange: () => {
      setChanges((count) => count + 1);
    },
    ...(required.includes(name as RequiredField)
      ? { rules: { required: REQUIRED_TEXT[name as RequiredField] } }
      : {}),
  });
  const customer = useFormsController({
    ...binding("customer"),
    name: "customer",
  });
  const quantity = useFormsController({
    ...binding("quantity"),
    name: "quantity",
    updateOn,
  });
  const price = useFormsController({ ...binding("price"), name: "price" });
  const delivery = useFormsController({
    ...binding("delivery"),
    name: "delivery",
  });
  const period = useFormsController({ ...binding("period"), name: "period" });
  const warehouse = useFormsController({
    ...binding("warehouse"),
    name: "warehouse",
  });
  const tags = useFormsController({ ...binding("tags"), name: "tags" });
  const urgent = useFormsController({ ...binding("urgent"), name: "urgent" });
  const account = useFormsController({
    ...binding("account"),
    name: "account",
  });

  // `props.value` is inferred from the form's value type.
  const quantityValue: number | null = quantity.props.value;
  const tagsValue: readonly string[] | null = tags.props.value;

  return (
    <div>
      <Form
        noValidate
        aria-label="Order"
        onSubmit={(event) => {
          void handleSubmit((order) => {
            setSubmitted(JSON.stringify(order));
          })(event);
        }}
      >
        <TextInput label="Customer" {...customer.props} />
        <NumberInput label="Quantity" min={1} {...quantity.props} />
        <AmountInput label="Price" currency="EUR" {...price.props} />
        <DateInput label="Delivery" locale="en-US" {...delivery.props} />
        <DateRangeInput label="Period" locale="en-US" {...period.props} />
        <Select label="Warehouse" options={WAREHOUSES} {...warehouse.props} />
        <Select label="Tags" multiple options={TAGS} {...tags.props} />
        <Checkbox label="Urgent" {...urgent.props} />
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
          setValues(JSON.stringify(getValues()));
        }}
      >
        Read
      </button>
      <button
        type="button"
        onClick={() => {
          reset();
        }}
      >
        Reset
      </button>
      <Status name="Submitted">{submitted}</Status>
      <Status name="Values">{values}</Status>
      <Status name="Watched">{JSON.stringify(watched)}</Status>
      <Status name="Changes">{changes}</Status>
      <Status name="Inferred">
        {JSON.stringify([quantityValue, tagsValue])}
      </Status>
    </div>
  );
}

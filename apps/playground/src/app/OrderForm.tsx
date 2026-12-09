import { useEffect, useMemo } from "react";
import {
  DefinedField,
  Field,
  Form,
  FormLayout,
  MessageSummary,
  TextInput,
  type WarningRule,
} from "@gridkitjs/forms";
import { plainDateFromDate } from "@gridkitjs/forms-core";
import { Lookup, type LookupPicker } from "@gridkitjs/forms-lookup";
import {
  useFormWarnings,
  useFormsController,
} from "@gridkitjs/forms-react-hook-form";
import { useForm, useWatch } from "react-hook-form";
import {
  createRecordSource,
  customerColumns,
  customerOption,
  customers,
  type Customer,
} from "../lookup/records";
import { BUTTON } from "./buttons";
import {
  creditLimit,
  customer,
  delivery,
  discount,
  notes,
  orderTotal,
  ordered,
  paid,
  product,
  quantity,
  status,
  total,
  unitPrice,
  valuesOfOrder,
  type Order,
  type OrderValues,
} from "./orders";

/** The customer lookup's server: every customer, answering after 150 ms. */
const customerSource = createRecordSource(
  { delay: 150 },
  { takeFailure: () => false, log: () => undefined },
);

/** The customer lookup's picker, F4: every customer, searched by code, name or city. */
const customerPicker: LookupPicker<number, Customer> = {
  rows: customers,
  columns: customerColumns,
  toOption: customerOption,
  searchFields: [
    { id: "code", label: "Code" },
    { id: "name", label: "Name" },
    { id: "city", label: "City" },
  ],
  gridProps: { sortableColumns: true },
};

/** A new order: confirmed today, everything else to fill in. */
function blankOrder(): OrderValues {
  return {
    customerId: null,
    product: null,
    quantity: 1,
    unitPrice: null,
    discount: null,
    status: "confirmed",
    ordered: plainDateFromDate(new Date()),
    delivery: null,
    paid: false,
    notes: null,
  };
}

/**
 * Unit price's warning: the order's total over the customer's credit
 * limit, written in `locale`. It never blocks the save.
 */
function overCreditLimit(locale: string): WarningRule<number, OrderValues> {
  const euros = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  return (_price, { values }) => {
    const sum = orderTotal(values);
    if (sum === null || values.customerId === null) {
      return null;
    }
    const limit = creditLimit(values.customerId);
    return sum > limit
      ? `The order passes the customer's credit limit of ${euros.format(limit)}`
      : null;
  };
}

export interface OrderFormProps {
  /** The order shown, or `null` for a new one. */
  readonly order: Order | null;
  readonly locale: string;
  /** Whether the fields take edits, or show the order read-only. */
  readonly editing: boolean;
  /** Whether the fields are held as they are, while a save or a question about them is open. */
  readonly locked: boolean;
  readonly saving: boolean;
  /** Told whether the form holds changes not saved, each time that changes. */
  readonly onDirtyChange: (dirty: boolean) => void;
  readonly onSave: (values: OrderValues) => void;
  readonly onCancel: () => void;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}

/**
 * The order's form, bound to react-hook-form. Most fields are drawn from
 * the definitions the grid's columns spread, so they read, check and
 * format values as the cells do; the customer is a lookup over the
 * customer records, with a picker on F4, and the notes a multiline text.
 * Delivery carries a react-hook-form rule comparing it with the order
 * date, and Unit price warns when the total passes the customer's credit
 * limit, checked again whenever a field the total depends on commits.
 */
export function OrderForm({
  order,
  locale,
  editing,
  locked,
  saving,
  onDirtyChange,
  onSave,
  onCancel,
  onEdit,
  onDelete,
}: OrderFormProps) {
  const values = useMemo(
    () => (order === null ? blankOrder() : valuesOfOrder(order)),
    [order],
  );
  const { control, handleSubmit, reset, setFocus, formState } =
    useForm<OrderValues>({
      values,
    });
  const warnings = useFormWarnings(control);
  const recheck = () => {
    void warnings.store.check();
  };
  const priceWarning = useMemo(() => overCreditLimit(locale), [locale]);

  const customerField = useFormsController({
    control,
    name: "customerId",
    onCommit: recheck,
  });
  const productField = useFormsController({ control, name: "product" });
  const quantityField = useFormsController({
    control,
    name: "quantity",
    onCommit: recheck,
  });
  const priceField = useFormsController({
    control,
    name: "unitPrice",
    warn: [priceWarning],
  });
  const discountField = useFormsController({
    control,
    name: "discount",
    onCommit: recheck,
  });
  const statusField = useFormsController({ control, name: "status" });
  const orderedField = useFormsController({ control, name: "ordered" });
  const deliveryField = useFormsController({
    control,
    name: "delivery",
    rules: {
      validate: (value, form) =>
        value === null || form.ordered === null || value >= form.ordered
          ? true
          : "Delivery can't come before the order date",
    },
  });
  const paidField = useFormsController({ control, name: "paid" });
  const notesField = useFormsController({ control, name: "notes" });
  const lines = useWatch({
    control,
    name: ["quantity", "unitPrice", "discount"],
  });

  // Read during render, so react-hook-form re-renders the form as it changes.
  const { isDirty } = formState;
  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (editing) {
      setFocus("customerId");
    }
  }, [editing, setFocus]);

  return (
    <Form
      noValidate
      aria-label={order === null ? "New order" : `Order ${order.id}`}
      mode={editing ? "edit" : "display"}
      disabled={locked}
      onSubmit={(event) => {
        void handleSubmit(async (submitted) => {
          // A warning never blocks: show what there is, and save anyway.
          await warnings.store.check();
          onSave(submitted);
        })(event);
      }}
    >
      <MessageSummary title="Problems with this order" />
      <FormLayout columns={2}>
        <Lookup<number, Customer>
          label={customer.label}
          required={customer.required}
          source={customerSource}
          picker={customerPicker}
          placeholder="Code or name"
          descriptions={[{ id: "description", label: "Name" }]}
          {...customerField.props}
        />
        <DefinedField definition={product} {...productField.props} />
        <DefinedField definition={status} {...statusField.props} />
        <DefinedField definition={quantity} {...quantityField.props} />
        <DefinedField definition={unitPrice} {...priceField.props} />
        <DefinedField definition={discount} {...discountField.props} />
        <DefinedField
          definition={total}
          value={orderTotal({
            quantity: lines[0],
            unitPrice: lines[1],
            discount: lines[2],
          })}
          readOnly
        />
        <DefinedField definition={ordered} {...orderedField.props} />
        <DefinedField definition={delivery} {...deliveryField.props} />
        <DefinedField definition={paid} {...paidField.props} />
        <Field label={notes.label} span="full">
          <TextInput multiline {...notesField.props} />
        </Field>
      </FormLayout>
      {/* Keyed apart, so the Save that replaces Edit is a new element: a
          button turned into a submit button during its own click submits. */}
      <div className="mt-5 flex flex-wrap gap-3">
        {editing ? (
          <>
            <button key="save" type="submit" className={BUTTON.primary}>
              {saving ? "Saving…" : order === null ? "Create order" : "Save"}
            </button>
            <button
              key="cancel"
              type="button"
              className={BUTTON.secondary}
              onClick={() => {
                reset();
                onCancel();
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              key="edit"
              type="button"
              className={BUTTON.primary}
              disabled={locked}
              onClick={onEdit}
            >
              Edit
            </button>
            <button
              key="delete"
              type="button"
              className={BUTTON.danger}
              disabled={locked}
              onClick={onDelete}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </Form>
  );
}

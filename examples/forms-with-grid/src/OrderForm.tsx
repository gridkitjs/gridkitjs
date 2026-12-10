import {
  DefinedField,
  Field,
  Form,
  FormLayout,
  type PlainDate,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import {
  customerOption,
  customerPicker,
  customers,
  ordered,
  paid,
  product,
  quantity,
  status,
  unitPrice,
  type Customer,
  type Order,
} from "./orders";

const customerOptions = customers.map(customerOption);

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * The order the form posts. Each input's hidden input holds its value in
 * the same form in every locale: a number as `1234.5`, a date as an ISO
 * date, a checkbox as `"true"` or `"false"`, a choice as its key.
 */
function orderFromForm(orderId: string, formData: FormData): Order {
  const customerId = Number(text(formData, "customerId"));
  return {
    id: orderId,
    customerId,
    customer: customers.find((entry) => entry.id === customerId)?.name ?? "",
    product: text(formData, "product"),
    quantity: Number(text(formData, "quantity")),
    unitPrice: Number(text(formData, "unitPrice")),
    status: text(formData, "status"),
    ordered: text(formData, "ordered") as PlainDate,
    paid: text(formData, "paid") === "true",
  };
}

export interface OrderFormProps {
  readonly order: Order;
  readonly onSave: (order: Order) => void;
}

/**
 * The chosen order's form: a customer lookup with the customers' grid on
 * F4, and a DefinedField for each definition the grid's columns spread.
 * The form refuses a submit while a field holds an error, so `onSave`
 * only ever sees a valid order.
 */
export function OrderForm({ order, onSave }: OrderFormProps) {
  return (
    <Form
      aria-label={`Order ${order.id}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(orderFromForm(order.id, new FormData(event.currentTarget)));
      }}
    >
      <h2>Order {order.id}</h2>
      <FormLayout columns={2}>
        <Field label="Customer" required span="full">
          <Lookup<number, Customer>
            name="customerId"
            options={customerOptions}
            picker={customerPicker}
            defaultValue={order.customerId}
            descriptions={[{ id: "description", label: "Name" }]}
          />
        </Field>
        <DefinedField
          definition={product}
          row={order}
          name="product"
          defaultValue={order.product}
        />
        <DefinedField
          definition={status}
          row={order}
          name="status"
          defaultValue={order.status}
        />
        <DefinedField
          definition={quantity}
          row={order}
          name="quantity"
          defaultValue={order.quantity}
        />
        <DefinedField
          definition={unitPrice}
          row={order}
          name="unitPrice"
          defaultValue={order.unitPrice}
        />
        <DefinedField
          definition={ordered}
          row={order}
          name="ordered"
          defaultValue={order.ordered}
        />
        <DefinedField
          definition={paid}
          row={order}
          name="paid"
          defaultValue={order.paid}
        />
      </FormLayout>
      <div className="actions">
        <button type="submit">Save</button>
      </div>
    </Form>
  );
}

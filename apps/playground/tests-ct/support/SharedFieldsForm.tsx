import { useState } from "react";
import { DefinedField, Form, FormLayout } from "@gridkitjs/forms";
import {
  annasOrder,
  customer,
  discount,
  due,
  giftWrap,
  placed,
  price,
  status,
} from "./sharedFields";

/** A submit's form data as text, field by field. */
function describe(formData: FormData): string {
  return [...formData.entries()]
    .map(
      ([name, value]) =>
        `${name}=${typeof value === "string" ? value : value.name}`,
    )
    .join("&");
}

/**
 * Anna's order in an `en-US` form drawn from the definitions in
 * `sharedFields.ts`, the ones `SharedFieldsGrid` spreads into columns: one
 * field per input kind, each starting from her order's value. Each submit
 * the form lets through is written to the "Submitted" output.
 */
export default function SharedFieldsForm() {
  const [submitted, setSubmitted] = useState("");
  const order = annasOrder;

  return (
    <div>
      <Form
        aria-label="Order"
        locale="en-US"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(describe(new FormData(event.currentTarget)));
        }}
      >
        <FormLayout columns={2}>
          <DefinedField
            definition={customer}
            row={order}
            name="customer"
            defaultValue={order.customer}
          />
          <DefinedField
            definition={price}
            row={order}
            name="price"
            defaultValue={order.price}
          />
          <DefinedField
            definition={status}
            row={order}
            name="status"
            defaultValue={order.status}
          />
          <DefinedField
            definition={discount}
            row={order}
            name="discount"
            defaultValue={order.discount}
          />
          <DefinedField
            definition={due}
            row={order}
            name="due"
            defaultValue={order.due}
          />
          <DefinedField
            definition={placed}
            row={order}
            name="placed"
            defaultValue={order.placed}
          />
          <DefinedField
            definition={giftWrap}
            row={order}
            name="giftWrap"
            defaultValue={order.giftWrap}
          />
        </FormLayout>
        <button type="submit">Save</button>
      </Form>
      <output aria-label="Submitted">{submitted}</output>
    </div>
  );
}

import type {
  FieldDefinition,
  Instant,
  OptionKey,
  PlainDate,
} from "@gridkitjs/forms-core";
import { renderToString } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";
import { definedInput } from "./definedInput";
import { DefinedField, type DefinedValue } from "./DefinedField";

interface Order {
  id: string;
  customer: string;
  price: number;
  status: "open" | "paid";
}

const customer = {
  field: "customer",
  label: "Customer",
  required: true,
} satisfies FieldDefinition<Order>;

const price = {
  field: "price",
  label: "Price",
  type: "currency",
  format: { currency: "EUR" },
  validate: (value) =>
    typeof value === "number" && value < 0
      ? "A price cannot be negative"
      : null,
} satisfies FieldDefinition<Order>;

const status = {
  field: "status",
  label: "Status",
  type: "string",
  options: [
    { value: "open", label: "Open" },
    { value: "paid", label: "Paid" },
  ],
} satisfies FieldDefinition<Order>;

describe("DefinedValue", () => {
  it("is the value the input for each type holds", () => {
    expectTypeOf<DefinedValue<{ field: "a" }>>().toEqualTypeOf<string>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "string" }>
    >().toEqualTypeOf<string>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "number" | "decimal" }>
    >().toEqualTypeOf<number>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "currency" | "percent" }>
    >().toEqualTypeOf<number>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "date" }>
    >().toEqualTypeOf<PlainDate>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "dateTime" }>
    >().toEqualTypeOf<Instant>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "time" }>
    >().toEqualTypeOf<Instant>();
    expectTypeOf<
      DefinedValue<{ field: "a"; type: "boolean" }>
    >().toEqualTypeOf<boolean>();
  });

  it("is an option's key for a definition with options, whatever its type", () => {
    expectTypeOf<DefinedValue<typeof status>>().toEqualTypeOf<string>();
    expectTypeOf<
      DefinedValue<{
        field: "priority";
        type: "number";
        options: readonly [
          { readonly value: 1; readonly label: "Low" },
          { readonly value: 2; readonly label: "High" },
        ];
      }>
    >().toEqualTypeOf<1 | 2>();
    expectTypeOf<
      DefinedValue<{
        field: "a";
        options: readonly { value: OptionKey; label: string }[];
      }>
    >().toEqualTypeOf<OptionKey>();
  });

  it("follows a definition written with satisfies", () => {
    expectTypeOf<DefinedValue<typeof price>>().toEqualTypeOf<number>();
    expectTypeOf<DefinedValue<typeof customer>>().toEqualTypeOf<string>();
  });

  it("is any field value for a definition typed only as FieldDefinition", () => {
    expectTypeOf<DefinedValue<FieldDefinition<Order>>>().toEqualTypeOf<
      string | number | boolean
    >();
  });
});

describe("the row a defined field takes", () => {
  const order: Order = { id: "1", customer: "Ada", price: 12, status: "paid" };
  const closed = {
    field: "price",
    type: "number",
    validate: (_value: unknown, row: Order | undefined) =>
      row?.status === "paid" ? "A paid order is closed" : null,
  } satisfies FieldDefinition<Order>;

  it("is the record the definition's functions name", () => {
    expect(
      renderToString(<DefinedField definition={closed} row={order} />),
    ).toContain("gridkit-forms-number-input");
    // @ts-expect-error A record the definition's functions do not take.
    void (<DefinedField definition={closed} row={{ id: "1" }} />);
  });

  it("is any record when no function names one", () => {
    void (<DefinedField definition={status} row={order} />);
    void (<DefinedField definition={status} row={{ id: "1" }} />);
  });
});

describe("definedInput", () => {
  it("picks a select for a definition with options, whatever its type", () => {
    expect(definedInput(status)).toEqual({
      kind: "select",
      options: status.options,
    });
    expect(
      definedInput({
        type: "boolean",
        options: [{ value: true, label: "Yes" }],
      }),
    ).toMatchObject({ kind: "select" });
  });

  it("picks a text input for a string or no type", () => {
    expect(definedInput({ type: "string" })).toEqual({ kind: "text" });
    expect(definedInput({})).toEqual({ kind: "text" });
  });

  it("gives a number input the field's number options", () => {
    expect(definedInput({ type: "number" })).toEqual({
      kind: "number",
      number: {},
    });
    expect(
      definedInput({ type: "decimal", format: { maximumFractionDigits: 3 } }),
    ).toEqual({ kind: "number", number: { maximumFractionDigits: 3 } });
  });

  it("gives a currency its code, or two fixed digits without one", () => {
    expect(definedInput(price)).toEqual({
      kind: "number",
      number: { currency: "EUR" },
    });
    expect(definedInput({ type: "currency" })).toEqual({
      kind: "number",
      number: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    });
  });

  it("draws a unit only with its style, as Intl does", () => {
    expect(
      definedInput({
        type: "number",
        format: { style: "unit", unit: "kilogram" },
      }),
    ).toEqual({ kind: "number", number: { unit: "kilogram" } });
    expect(
      definedInput({ type: "number", format: { currency: "EUR" } }),
    ).toEqual({ kind: "number", number: {} });
  });

  it("picks a percent input for a percent, with the format's digits", () => {
    expect(
      definedInput({ type: "percent", format: { maximumFractionDigits: 1 } }),
    ).toEqual({ kind: "percent", digits: { maximumFractionDigits: 1 } });
  });

  it("picks a date input displayed with the format", () => {
    expect(
      definedInput({ type: "date", format: { dateStyle: "long" } }),
    ).toEqual({ kind: "date", displayFormat: { dateStyle: "long" } });
  });

  it("picks an instant date-time input for a date-time or a time, in the format's zone", () => {
    expect(
      definedInput({ type: "time", format: { timeZone: "Asia/Tokyo" } }),
    ).toEqual({
      kind: "dateTime",
      displayFormat: { timeZone: "Asia/Tokyo" },
      timeZone: "Asia/Tokyo",
    });
    expect(definedInput({ type: "dateTime" })).toEqual({
      kind: "dateTime",
      displayFormat: undefined,
      timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("picks a checkbox for a boolean", () => {
    expect(definedInput({ type: "boolean" })).toEqual({ kind: "checkbox" });
  });
});

describe("a defined field on the server", () => {
  it("labels the field, marks it required and submits its value", () => {
    const html = renderToString(
      <DefinedField
        definition={customer}
        id="customer"
        name="customer"
        defaultValue="Ada"
      />,
    );
    expect(html).toContain(">Customer<");
    expect(html).toContain("is-required");
    expect(html).toContain('class="gridkit-forms-text-input');
    expect(html).toContain('type="hidden" name="customer" value="Ada"');
  });

  it("draws the input for each type", () => {
    const inputs: readonly [FieldDefinition<Order>, string][] = [
      [price, "gridkit-forms-number-input"],
      [{ field: "price", type: "percent" }, "gridkit-forms-percent-input"],
      [status, "gridkit-forms-select"],
      [{ field: "price", type: "date" }, "gridkit-forms-date-input"],
      [{ field: "price", type: "time" }, "gridkit-forms-date-time-input"],
      [{ field: "price", type: "boolean" }, "gridkit-forms-checkbox"],
    ];
    for (const [definition, rootClass] of inputs) {
      expect(
        renderToString(<DefinedField definition={definition} />),
      ).toContain(rootClass);
    }
  });

  it("shows a value through the definition's valueFormatter, with the row", () => {
    const html = renderToString(
      <DefinedField
        definition={{
          field: "price",
          type: "number",
          valueFormatter: (value, row: Order | undefined) =>
            `${String(value)} for ${row?.customer ?? "nobody"}`,
        }}
        row={{ id: "1", customer: "Ada", price: 12, status: "open" }}
        defaultValue={12}
      />,
    );
    expect(html).toContain('value="12 for Ada"');
  });

  it("does not mark a required checkbox, which always holds a value", () => {
    const html = renderToString(
      <DefinedField
        definition={{
          field: "paid",
          label: "Paid",
          type: "boolean",
          required: true,
        }}
      />,
    );
    expect(html).not.toContain("is-required");
  });
});

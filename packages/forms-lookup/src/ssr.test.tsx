import { Field } from "@gridkitjs/forms";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Lookup, type LookupOption } from "./index";

interface Customer {
  readonly name: string;
  readonly city: string;
}

const CUSTOMERS: readonly LookupOption<string, Customer>[] = [
  {
    value: "C-0042",
    label: "C-0042",
    description: "Acme Ltd",
    columns: { city: "Skopje" },
    data: { name: "Acme Ltd", city: "Skopje" },
  },
];

describe("a lookup on the server", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the code, the descriptions and the hidden input", () => {
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    const html = renderToString(
      <Field label="Customer">
        <Lookup
          name="customer"
          options={CUSTOMERS}
          defaultValue="C-0042"
          descriptions={[
            { id: "description", label: "Name" },
            { id: "city", label: "City" },
          ]}
        />
      </Field>,
    );
    expect(html).toContain('role="combobox"');
    expect(html).toContain('value="C-0042"');
    expect(html).toContain("Acme Ltd");
    expect(html).toContain("Skopje");
    expect(html).toContain('type="hidden" name="customer" value="C-0042"');
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("renders several values as chips with their descriptions", () => {
    const error = vi.spyOn(console, "error");
    const html = renderToString(
      <Field label="Recipients">
        <Lookup
          multiple
          name="recipients"
          options={CUSTOMERS}
          defaultValue={["C-0042"]}
        />
      </Field>,
    );
    expect(html).toContain('class="gridkit-forms-chip-label">C-0042');
    expect(html).toContain(
      'class="gridkit-forms-lookup-chip-description">Acme Ltd',
    );
    expect(html).toContain('type="hidden" name="recipients" value="C-0042"');
    expect(error).not.toHaveBeenCalled();
  });

  it("imports without touching window", async () => {
    expect(typeof window).toBe("undefined");
    const module = await import("./index");
    expect(module.Lookup).toBeTypeOf("function");
  });
});

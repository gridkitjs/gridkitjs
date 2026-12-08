// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import TanStackFormHarness, {
  type RequiredField,
} from "./support/formLibraries/TanStackFormHarness";
import TanStackFormLinesHarness from "./support/formLibraries/TanStackFormLinesHarness";
import { typeInto } from "./support/forms/typeInto";

/** The start of the number input's message for "12,3,4", text it cannot read. */
const UNREADABLE = "Use “.” for decimals";

function status(root: MountResult, name: string) {
  return root.getByRole("status", { name, exact: true });
}

function button(root: MountResult, name: string) {
  return root.getByRole("button", { name, exact: true });
}

function textbox(root: MountResult, name: string) {
  return root.getByRole("textbox", { name, exact: true });
}

function spinbutton(root: MountResult, name: string) {
  return root.getByRole("spinbutton", { name, exact: true });
}

function combobox(root: MountResult, name: string) {
  return root.getByRole("combobox", { name, exact: true });
}

/** A message an input shows under it. */
function message(root: MountResult, text: string) {
  return root.locator(".gridkit-forms-message-text").filter({ hasText: text });
}

/**
 * Presses Save. Focus moves to it first, so the field left shows its own
 * messages, and moves what is below it, before the press lands.
 */
async function save(root: MountResult) {
  await button(root, "Save").focus();
  await button(root, "Save").click();
}

async function pick(
  page: Page,
  root: MountResult,
  label: string,
  option: string,
) {
  await combobox(root, label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** The JSON a status holds, read back. */
async function statusJson(root: MountResult, name: string): Promise<unknown> {
  const text = (await status(root, name).textContent()) ?? "";
  return text === "" ? null : (JSON.parse(text) as unknown);
}

test.describe("useFormsField", () => {
  test("hands TanStack Form every input's value", async ({ mount, page }) => {
    const root = await mount(<TanStackFormHarness />);

    await typeInto(textbox(root, "Customer"), "Acme");
    await typeInto(spinbutton(root, "Quantity"), "12");
    await typeInto(spinbutton(root, "Price Amount"), "9.5");
    await spinbutton(root, "Delivery month").click();
    await page.keyboard.type("05042026");
    await spinbutton(root, "Period From month").click();
    await page.keyboard.type("05042026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("05092026");
    await pick(page, root, "Warehouse", "Bitola");
    await pick(page, root, "Tags", "Gift");
    await page.keyboard.press("Escape");
    await root.getByRole("checkbox", { name: "Urgent" }).check();
    await typeInto(combobox(root, "Account"), "C-0012");
    await page.keyboard.press("Enter");

    await button(root, "Read").click();
    await expect
      .poll(() => statusJson(root, "Values"))
      .toEqual({
        customer: "Acme",
        quantity: 12,
        price: { amount: 9.5, currency: "EUR" },
        delivery: "2026-05-04",
        period: { start: "2026-05-04", end: "2026-05-10" },
        warehouse: "bitola",
        tags: ["gift"],
        urgent: true,
        account: 12,
      });
    await expect(status(root, "Inferred")).toHaveText('[12,["gift"],false]');

    await save(root);
    await expect
      .poll(() => statusJson(root, "Submitted"))
      .toMatchObject({ customer: "Acme", quantity: 12, urgent: true });
  });

  test("shows the form's default values with no onChange", async ({
    mount,
  }) => {
    const root = await mount(
      <TanStackFormHarness
        defaultValues={{ customer: "Acme", quantity: 3, warehouse: "skopje" }}
      />,
    );
    await expect(textbox(root, "Customer")).toHaveValue("Acme");
    await expect(spinbutton(root, "Quantity")).toHaveValue("3");
    await expect(combobox(root, "Warehouse")).toHaveText(/Skopje/);
    await expect(status(root, "Changes")).toHaveText("0");
  });

  test('with updateOn="commit", the form sees the value only once it commits', async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormHarness updateOn="commit" />);
    await typeInto(spinbutton(root, "Quantity"), "5");
    await expect(spinbutton(root, "Quantity")).toHaveValue("5");
    await expect(status(root, "Watched")).toHaveText("null");

    await spinbutton(root, "Quantity").press("Tab");
    await expect(status(root, "Watched")).toHaveText("5");
  });

  test("shows a library required error as the input's message", async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormHarness required={["customer"]} />);
    await save(root);
    await expect(message(root, "Enter a customer")).toBeVisible();
    await expect(textbox(root, "Customer")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(status(root, "Submitted")).toHaveText("");

    await typeInto(textbox(root, "Customer"), "Acme");
    await expect(message(root, "Enter a customer")).toHaveCount(0);
    await save(root);
    await expect(status(root, "Submitted")).not.toHaveText("");
  });

  test("keeps a value whose last keystroke also ends the input's own error, after a refused submit", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TanStackFormHarness required={["delivery"]} />);
    await save(root);
    await expect(message(root, "Enter a delivery date")).toBeVisible();

    // The year's last digit both completes the date, a change, and ends
    // the "incomplete date" error, which revalidates in the same event.
    await spinbutton(root, "Delivery month").click();
    await page.keyboard.type("05042026");
    await expect(spinbutton(root, "Delivery year")).toHaveValue("2026");
    await expect(message(root, "Enter a delivery date")).toHaveCount(0);
    await save(root);
    await expect
      .poll(() => statusJson(root, "Submitted"))
      .toMatchObject({ delivery: "2026-05-04" });
  });
});

test.describe("an error the input holds blocks the submit", () => {
  test("unreadable text", async ({ mount }) => {
    const root = await mount(<TanStackFormHarness />);
    await typeInto(spinbutton(root, "Quantity"), "12,3,4");
    await save(root);
    await expect(message(root, UNREADABLE)).toBeVisible();
    await expect(spinbutton(root, "Quantity")).toBeFocused();
    await expect(status(root, "Can submit")).toHaveText("false");
    await expect(status(root, "Submitted")).toHaveText("");

    await spinbutton(root, "Quantity").fill("");
    await expect(status(root, "Can submit")).toHaveText("true");
    await typeInto(spinbutton(root, "Quantity"), "12");
    await expect(message(root, UNREADABLE)).toHaveCount(0);
    await save(root);
    await expect
      .poll(() => statusJson(root, "Submitted"))
      .toMatchObject({ quantity: 12 });
  });

  test("text that reads again, to the value the form already holds, clears the error", async ({
    mount,
  }) => {
    const root = await mount(
      <TanStackFormHarness defaultValues={{ quantity: 12 }} />,
    );
    await spinbutton(root, "Quantity").click();
    await spinbutton(root, "Quantity").press("End");
    await spinbutton(root, "Quantity").pressSequentially(",3,4");
    await save(root);
    await expect(message(root, UNREADABLE)).toBeVisible();
    await expect(spinbutton(root, "Quantity")).toBeFocused();
    await expect(status(root, "Can submit")).toHaveText("false");

    await spinbutton(root, "Quantity").press("End");
    for (let count = 0; count < 3; count += 1) {
      await spinbutton(root, "Quantity").press("Backspace");
    }
    await expect(spinbutton(root, "Quantity")).toHaveValue("12");
    await expect(message(root, UNREADABLE)).toHaveCount(0);
    await expect(status(root, "Can submit")).toHaveText("true");
    await expect(status(root, "Changes")).toHaveText("0");
  });

  test("a value below the input's minimum", async ({ mount }) => {
    const root = await mount(<TanStackFormHarness />);
    await typeInto(spinbutton(root, "Quantity"), "0");
    await save(root);
    await expect(spinbutton(root, "Quantity")).toBeFocused();
    await expect(spinbutton(root, "Quantity")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(status(root, "Can submit")).toHaveText("false");
    await expect(status(root, "Submitted")).toHaveText("");
  });

  test("a lookup code with no match", async ({ mount }) => {
    const root = await mount(<TanStackFormHarness />);
    await typeInto(combobox(root, "Account"), "ZZZ");
    await save(root);
    await expect(combobox(root, "Account")).toBeFocused();
    await expect(message(root, "ZZZ")).toBeVisible();
    await expect(status(root, "Submitted")).toHaveText("");
  });

  test("a lookup code still being checked refuses the submit, and the next one goes through", async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormHarness lookupDelay={600} />);
    await typeInto(combobox(root, "Account"), "C-0042");
    await save(root);
    await expect(root.locator(".gridkit-forms-lookup")).toHaveClass(
      /is-checking/,
    );
    await expect(combobox(root, "Account")).toBeFocused();
    await expect(status(root, "Submitted")).toHaveText("");

    await expect(root.locator(".gridkit-forms-lookup")).not.toHaveClass(
      /is-checking/,
    );
    await expect(combobox(root, "Account")).not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(status(root, "Can submit")).toHaveText("true");
    await save(root);
    await expect
      .poll(() => statusJson(root, "Submitted"))
      .toMatchObject({ account: 42 });
  });

  test("an input in an array field's line", async ({ mount }) => {
    const root = await mount(<TanStackFormLinesHarness />);
    await typeInto(textbox(root, "Product 1"), "Bolts");
    await typeInto(spinbutton(root, "Quantity 1"), "4");
    await typeInto(textbox(root, "Product 2"), "Nuts");
    await typeInto(spinbutton(root, "Quantity 2"), "12,3,4");
    await save(root);
    await expect(spinbutton(root, "Quantity 2")).toBeFocused();
    await expect(status(root, "Submitted")).toHaveText("");

    await spinbutton(root, "Quantity 2").fill("");
    await typeInto(spinbutton(root, "Quantity 2"), "6");
    await save(root);
    await expect(status(root, "Submitted")).toHaveText(
      JSON.stringify([
        { product: "Bolts", quantity: 4 },
        { product: "Nuts", quantity: 6 },
      ]),
    );
  });
});

test.describe("FormsField", () => {
  test("binds each line of an array field, a line added included", async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormLinesHarness />);
    await typeInto(textbox(root, "Product 1"), "Bolts");
    await typeInto(spinbutton(root, "Quantity 1"), "4");
    await typeInto(textbox(root, "Product 2"), "Nuts");
    await typeInto(spinbutton(root, "Quantity 2"), "6");
    await button(root, "Add line").click();
    await typeInto(textbox(root, "Product 3"), "Washers");
    await typeInto(spinbutton(root, "Quantity 3"), "8");
    await save(root);
    await expect(status(root, "Submitted")).toHaveText(
      JSON.stringify([
        { product: "Bolts", quantity: 4 },
        { product: "Nuts", quantity: 6 },
        { product: "Washers", quantity: 8 },
      ]),
    );
  });
});

test.describe("the library's errors show under showMessages", () => {
  /** Types a customer and deletes it, which the library's validator refuses. */
  async function typeAndClear(root: MountResult) {
    await typeInto(textbox(root, "Customer"), "A");
    await textbox(root, "Customer").press("Backspace");
    await expect(status(root, "Can submit")).toHaveText("false");
  }

  test('"touched", the default: once the field commits', async ({ mount }) => {
    const root = await mount(<TanStackFormHarness required={["customer"]} />);
    await typeAndClear(root);
    await expect(message(root, "Enter a customer")).toHaveCount(0);

    await textbox(root, "Customer").press("Tab");
    await expect(message(root, "Enter a customer")).toBeVisible();
  });

  test('"input": as soon as the field changes', async ({ mount }) => {
    const root = await mount(
      <TanStackFormHarness required={["customer"]} showMessages="input" />,
    );
    await typeAndClear(root);
    await expect(message(root, "Enter a customer")).toBeVisible();
    await expect(textbox(root, "Customer")).toBeFocused();
  });

  test('"submit": only after a submit attempt', async ({ mount }) => {
    const root = await mount(
      <TanStackFormHarness required={["customer"]} showMessages="submit" />,
    );
    await typeAndClear(root);
    await textbox(root, "Customer").press("Tab");
    await expect(message(root, "Enter a customer")).toHaveCount(0);

    await save(root);
    await expect(message(root, "Enter a customer")).toBeVisible();
    await expect(textbox(root, "Customer")).toBeFocused();
  });
});

test.describe("focusFirstInvalid", () => {
  const targets: readonly {
    readonly field: RequiredField;
    readonly control: (root: MountResult) => ReturnType<typeof textbox>;
  }[] = [
    { field: "customer", control: (root) => textbox(root, "Customer") },
    { field: "quantity", control: (root) => spinbutton(root, "Quantity") },
    {
      field: "delivery",
      control: (root) => spinbutton(root, "Delivery month"),
    },
    { field: "warehouse", control: (root) => combobox(root, "Warehouse") },
    { field: "account", control: (root) => combobox(root, "Account") },
  ];
  for (const { field, control } of targets) {
    test(`lands on ${field}`, async ({ mount }) => {
      const root = await mount(
        <TanStackFormHarness required={[field, "account"]} />,
      );
      await save(root);
      await expect(control(root)).toBeFocused();
      await expect(status(root, "Submitted")).toHaveText("");
    });
  }

  test("focuses the first invalid field of an empty required form", async ({
    mount,
  }) => {
    const root = await mount(
      <TanStackFormHarness required={["customer", "quantity", "account"]} />,
    );
    await save(root);
    await expect(textbox(root, "Customer")).toBeFocused();
    await expect(message(root, "Enter a customer")).toBeVisible();
    await expect(status(root, "Submitted")).toHaveText("");
  });

  test("goes by document order, past fields that are valid", async ({
    mount,
  }) => {
    const root = await mount(
      <TanStackFormHarness
        required={["customer", "account"]}
        defaultValues={{ customer: "Acme" }}
      />,
    );
    await save(root);
    await expect(combobox(root, "Account")).toBeFocused();
    await expect(status(root, "Submitted")).toHaveText("");
  });
});

test.describe("form.reset()", () => {
  test("drops unreadable text and hides messages, with no onChange", async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormHarness required={["customer"]} />);
    await typeInto(textbox(root, "Customer"), "Acme");
    await typeInto(spinbutton(root, "Quantity"), "12,3,4");
    await spinbutton(root, "Quantity").press("Tab");
    await expect(message(root, UNREADABLE)).toBeVisible();
    const changes = (await status(root, "Changes").textContent()) ?? "";

    await button(root, "Reset").click();
    await expect(textbox(root, "Customer")).toHaveValue("");
    await expect(spinbutton(root, "Quantity")).toHaveValue("");
    await expect(message(root, UNREADABLE)).toHaveCount(0);
    await expect(status(root, "Changes")).toHaveText(changes);

    await save(root);
    await expect(message(root, "Enter a customer")).toBeVisible();
    await expect(message(root, UNREADABLE)).toHaveCount(0);
    await expect(textbox(root, "Customer")).toBeFocused();
  });

  test("hides a library error shown after a refused submit", async ({
    mount,
  }) => {
    const root = await mount(<TanStackFormHarness required={["customer"]} />);
    await save(root);
    await expect(message(root, "Enter a customer")).toBeVisible();

    await button(root, "Reset").click();
    await expect(message(root, "Enter a customer")).toHaveCount(0);
    await expect(status(root, "Changes")).toHaveText("0");
  });
});

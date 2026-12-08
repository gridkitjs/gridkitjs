// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import TanStackFormHarness from "./support/formLibraries/TanStackFormHarness";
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
});

test.describe("focusFirstInvalid", () => {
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

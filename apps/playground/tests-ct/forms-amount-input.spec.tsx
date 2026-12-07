// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import AmountInputHarness from "./support/forms/AmountInputHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

const CURRENCIES = ["EUR", "USD", "JPY", "KWD"];

function amount(root: MountResult): Locator {
  return root.getByRole("spinbutton", { name: "Price Amount" });
}

function currency(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Price Currency" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox");
}

/** Empties the event log, for the action under test. */
async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/** The logged events of one handler, oldest first. */
async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

/** Opens the currency list from the keyboard and chooses `code`. */
async function chooseCurrency(
  root: MountResult,
  page: Page,
  code: string,
): Promise<void> {
  await currency(root).focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(listbox(page)).toBeVisible();
  await listbox(page).getByRole("option", { name: code }).click();
  await expect(listbox(page)).toBeHidden();
}

test.describe("AmountInput: currencies", () => {
  test("a currency with fewer decimals rounds the amount in the same change", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await typeInto(amount(root), "1234.56");
    await clearEvents(root);
    await chooseCurrency(root, page, "JPY");

    await expect(amount(root)).toHaveValue("1,235");
    await expect(currency(root)).toHaveText("JPY");
    const changes = await eventsOf(root, "onChange");
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      value: { amount: 1235, currency: "JPY" },
      previousValue: { amount: 1234.56, currency: "EUR" },
      changedPart: "currency",
      decimal: "1235",
      formatted: "¥1,235",
    });
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);
  });

  test("a currency with more decimals keeps the amount and writes them", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 12, currency: "JPY" }}
      />,
    );
    await expect(amount(root)).toHaveValue("12");

    await chooseCurrency(root, page, "KWD");

    await expect(amount(root)).toHaveValue("12.000");
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { amount: 12, currency: "KWD" },
      changedPart: "currency",
    });
  });

  test("KWD keeps three decimals", async ({ mount, page }) => {
    const root = await mount(
      <AmountInputHarness locale="en-US" currency="KWD" />,
    );
    const control = root.getByRole("spinbutton", { name: "Price Amount" });

    await typeInto(control, "1.5");
    await page.keyboard.press("Tab");

    await expect(control).toHaveValue("1.500");
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { amount: 1.5, currency: "KWD" },
      decimal: "1.5",
    });
    await expect(root.locator(".gridkit-forms-number-input-affix")).toHaveText(
      "KWD",
    );
    await expect(currency(root)).toHaveCount(0);
  });

  test("types with the locale's separators", async ({ mount, page }) => {
    const root = await mount(
      <AmountInputHarness
        locale="de-DE"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await typeInto(amount(root), "1234,5");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    await expect(amount(root)).toHaveValue("1.234,50");
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { amount: 1234.5, currency: "EUR" },
      formatted: "1.234,50 €",
    });
  });

  test("lists the currencies from a source and names each", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        sourceDelay={300}
        defaultValue={{ amount: 10, currency: "EUR" }}
      />,
    );
    await expect(currency(root)).toHaveText("EUR");

    await currency(root).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(listbox(page).getByRole("option")).toHaveCount(4);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(currency(root)).toHaveText("USD");
    await expect(amount(root)).toHaveValue("10.00");
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { amount: 10, currency: "USD" },
      changedPart: "currency",
    });
  });

  test("keeps the currency while the amount is empty", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 10, currency: "USD" }}
        name="price"
      />,
    );

    await amount(root).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    await expect(currency(root)).toHaveText("USD");
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: null,
    });
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["price.amount", ""],
        ["price.currency", "USD"],
      ]),
    );
  });

  test("an amount with no currency marks the picker", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness locale="en-US" currencies={CURRENCIES} />,
    );

    await typeInto(amount(root), "5");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    await expect(currency(root)).toHaveAttribute("aria-invalid", "true");
    await expect(amount(root)).not.toHaveAttribute("aria-invalid", "true");
    await expect(root.getByText("Choose a currency")).toBeVisible();

    await chooseCurrency(root, page, "USD");

    await expect(currency(root)).not.toHaveAttribute("aria-invalid", "true");
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { amount: 5, currency: "USD" },
    });
  });
});

test.describe("AmountInput: keyboard and focus", () => {
  test("Tab goes from the amount to the picker and out, with one commit", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await amount(root).focus();
    await page.keyboard.type("10");
    await page.keyboard.press("Tab");
    await expect(currency(root)).toBeFocused();
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);

    await page.keyboard.press("Alt+ArrowDown");
    await expect(currency(root)).toHaveAttribute("aria-expanded", "true");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(listbox(page)).toBeHidden();
    await expect(currency(root)).toBeFocused();
    await expect(currency(root)).toHaveText("USD");
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);
    await expect(root.getByTestId("submitted")).toHaveText("none");

    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "Next" })).toBeFocused();
    const commits = await eventsOf(root, "onCommit");
    expect(commits).toHaveLength(1);
    expect(commits[0]).toMatchObject({
      value: { amount: 10, currency: "USD" },
      trigger: "tab",
      changed: true,
    });
    expect(await eventsOf(root, "onFocus")).toHaveLength(1);
    expect(await eventsOf(root, "onBlur")).toHaveLength(1);
    expect((await loggedEvents(root)).at(-1)?.name).toBe("onBlur");
  });

  test("Shift+Tab goes back from the picker to the amount without a commit", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await currency(root).focus();
    await page.keyboard.press("Shift+Tab");

    await expect(amount(root)).toBeFocused();
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);
    expect(await eventsOf(root, "onBlur")).toHaveLength(0);
  });

  test("a click on the picker opens it and keeps focus in the field", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await typeInto(amount(root), "3");
    await currency(root).click();

    await expect(listbox(page)).toBeVisible();
    await expect(currency(root)).toBeFocused();
    await listbox(page).getByRole("option", { name: "JPY" }).click();
    await expect(currency(root)).toBeFocused();
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);
    expect(await eventsOf(root, "onBlur")).toHaveLength(0);
  });

  test("names the group and each part", async ({ mount }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await expect(root.getByRole("group", { name: "Price" })).toBeVisible();
    await expect(amount(root)).toBeVisible();
    await expect(currency(root)).toBeVisible();
    await expect(currency(root)).toHaveAttribute("aria-haspopup", "listbox");
  });

  test("steps the amount by the currency's step", async ({ mount, page }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 10, currency: "EUR" }}
        stepper="end"
      />,
    );

    await amount(root).focus();
    await page.keyboard.press("ArrowUp");

    await expect(amount(root)).toHaveValue("11.00");
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { amount: 11, currency: "EUR" },
      changedPart: "amount",
      source: "step",
    });
  });
});

test.describe("AmountInput: events", () => {
  test("fire in order, naming the part that changed", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    await typeInto(amount(root), "7");
    const typed = (await loggedEvents(root)).map((event) => event.name);
    expect(typed).toEqual([
      "onFocus",
      "onInput",
      "onBeforeChange",
      "onChange",
      "onValidate",
    ]);
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { amount: 7, currency: "EUR" },
      previousValue: null,
      changedPart: "amount",
      source: "typing",
      decimal: "7",
      formatted: "€7.00",
    });

    await clearEvents(root);
    await chooseCurrency(root, page, "USD");
    const chosen = await loggedEvents(root);
    expect(
      chosen
        .map((event) => event.name)
        .filter((name) => name !== "onOpenChange"),
    ).toEqual(["onInput", "onBeforeChange", "onChange", "onValidate"]);
    expect(chosen.find((event) => event.name === "onChange")).toMatchObject({
      changedPart: "currency",
      source: "picker",
    });

    await clearEvents(root);
    await page.keyboard.press("Tab");
    const left = (await loggedEvents(root)).map((event) => event.name);
    expect(left).toEqual(["onBeforeCommit", "onCommit", "onBlur"]);
  });
});

test.describe("AmountInput: states", () => {
  test("display mode writes the amount with its currency", async ({
    mount,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 1234.5, currency: "EUR" }}
        mode="display"
      />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "€1,234.50",
    );
    await expect(root.getByRole("spinbutton")).toHaveCount(0);
  });

  test("read-only shows both parts and changes neither", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 5, currency: "EUR" }}
        readOnly
      />,
    );

    await expect(amount(root)).toHaveAttribute("readonly", "");
    await expect(currency(root)).toHaveAttribute("aria-readonly", "true");
    await currency(root).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(listbox(page)).toBeHidden();
    await expect(currency(root)).toHaveText("EUR");
  });

  test("disabled disables both parts", async ({ mount }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 5, currency: "EUR" }}
        disabled
      />,
    );

    await expect(amount(root)).toBeDisabled();
    await expect(currency(root)).toBeDisabled();
  });

  test("renders its class names", async ({ mount, page }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
        density="compact"
      />,
    );

    const input = root.locator(".gridkit-forms-amount-input");
    await expect(input).toHaveClass(/\bgridkit-forms-number-input\b/);
    await expect(input).toHaveClass(/\bis-compact\b/);
    const picker = input.locator(
      ".gridkit-forms-control > .gridkit-forms-amount-input-currency",
    );
    await expect(picker).toHaveCount(1);
    await expect(picker).not.toHaveClass(/\bis-open\b/);
    await currency(root).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(picker).toHaveClass(/\bis-open\b/);
    await expect(page.locator(".gridkit-forms-select-popup")).toBeVisible();
  });
});

test.describe("AmountInput: styles", () => {
  /** The inline edges of the box and the picker, in pixels. */
  async function edges(root: MountResult) {
    const box = await root.locator(".gridkit-forms-control").boundingBox();
    const picker = await root
      .locator(".gridkit-forms-amount-input-currency")
      .boundingBox();
    if (box === null || picker === null) {
      throw new Error("The box or the picker is not drawn");
    }
    return { box, picker };
  }

  test("the picker sits inside the box, at its inline end", async ({
    mount,
  }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    const { box, picker } = await edges(root);
    expect(Math.round(picker.y)).toBeGreaterThanOrEqual(Math.round(box.y));
    expect(Math.round(picker.y + picker.height)).toBeLessThanOrEqual(
      Math.round(box.y + box.height),
    );
    expect(box.x + box.width - (picker.x + picker.width)).toBeLessThan(2);
    expect(picker.x).toBeGreaterThan(box.x + box.width / 2);
  });

  test("right to left, the picker sits at the left", async ({ mount }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        dir="rtl"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    const { box, picker } = await edges(root);
    expect(picker.x - box.x).toBeLessThan(2);
  });

  test("a stepper closes up to the picker", async ({ mount }) => {
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
        stepper="end"
      />,
    );

    const stepper = await root.locator(".gridkit-forms-stepper").boundingBox();
    const { picker } = await edges(root);
    expect(stepper).not.toBeNull();
    expect(
      Math.abs((stepper?.x ?? 0) + (stepper?.width ?? 0) - picker.x),
    ).toBeLessThan(2);
  });

  test("at a narrow width, as at 200% zoom, the picker stays in the box", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultValue={{ amount: 1234567.89, currency: "EUR" }}
        stepper="end"
      />,
    );

    const { box, picker } = await edges(root);
    expect(picker.x + picker.width).toBeLessThanOrEqual(box.x + box.width + 1);
    expect(picker.width).toBeGreaterThan(40);
  });

  test("in forced colours the picker's divider is drawn in the text colour", async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const root = await mount(
      <AmountInputHarness
        locale="en-US"
        currencies={CURRENCIES}
        defaultCurrency="EUR"
      />,
    );

    const picker = root.locator(".gridkit-forms-amount-input-currency");
    const divider = await picker.evaluate(
      (element) => getComputedStyle(element).borderInlineStartWidth,
    );
    expect(divider).not.toBe("0px");
  });
});

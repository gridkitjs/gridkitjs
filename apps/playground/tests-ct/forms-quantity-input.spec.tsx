// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { loggedEvents } from "./support/forms/loggedEvents";
import QuantityInputHarness from "./support/forms/QuantityInputHarness";
import { typeInto } from "./support/forms/typeInto";

function quantity(root: MountResult): Locator {
  return root.getByRole("spinbutton", { name: "Stock Quantity" });
}

function unit(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Stock Unit" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox");
}

/** The logged events of one handler, oldest first. */
async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

/** Opens the unit list from the keyboard and chooses the option named `name`. */
async function chooseUnit(
  root: MountResult,
  page: Page,
  name: string,
): Promise<void> {
  await unit(root).focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(listbox(page)).toBeVisible();
  await listbox(page).getByRole("option", { name }).click();
  await expect(listbox(page)).toBeHidden();
}

test.describe("QuantityInput: units", () => {
  test("each unit keeps its own decimals; a unit with fewer rounds", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="en-US"
        defaultValue={{ quantity: 2.345, unit: "kg" }}
      />,
    );
    await expect(quantity(root)).toHaveValue("2.345");
    await expect(unit(root)).toHaveText("kg");

    await chooseUnit(root, page, "pcs");

    await expect(quantity(root)).toHaveValue("2");
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { quantity: 2, unit: "pcs" },
      previousValue: { quantity: 2.345, unit: "kg" },
      changedPart: "unit",
    });
  });

  test("pieces take whole numbers only", async ({ mount, page }) => {
    const root = await mount(
      <QuantityInputHarness locale="en-US" defaultUnit="pcs" />,
    );

    await typeInto(quantity(root), "12.5");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { quantity: 125, unit: "pcs" },
      changedPart: "quantity",
    });
    await expect(quantity(root)).toHaveValue("125");
  });

  test("kilograms keep three decimals", async ({ mount, page }) => {
    const root = await mount(
      <QuantityInputHarness locale="en-US" defaultUnit="kg" />,
    );

    await typeInto(quantity(root), "1.25");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    await expect(quantity(root)).toHaveValue("1.25");
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { quantity: 1.25, unit: "kg" },
      formatted: "1.25 kg",
    });
  });

  test("an app's own unit shows its label", async ({ mount }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="en-US"
        defaultValue={{ quantity: 3, unit: "pallet" }}
      />,
    );

    await expect(unit(root)).toHaveText("pallets");
  });

  test("display mode writes the quantity with its unit", async ({ mount }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="en-US"
        defaultValue={{ quantity: 3, unit: "pallet" }}
        mode="display"
      />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "3 pallets",
    );
  });

  test("Intl names its units in the locale and the length asked for", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="en-US"
        units={["kilogram", "liter", "meter"]}
        unitDisplay="long"
        defaultUnit="kilogram"
      />,
    );

    await expect(unit(root)).toHaveText("kilogram");
    await unit(root).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(
      listbox(page).getByRole("option", { name: "liter" }),
    ).toBeVisible();
  });

  test("Intl's short names list the long name below", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="de-DE"
        units={["kilogram", "liter"]}
        defaultUnit="kilogram"
      />,
    );

    await expect(unit(root)).toHaveText("kg");
    await unit(root).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(
      listbox(page).getByRole("option", { name: "l Liter" }),
    ).toBeVisible();
  });

  test("a fixed unit is drawn beside the quantity", async ({ mount, page }) => {
    const root = await mount(
      <QuantityInputHarness locale="en-US" unit="kilogram" />,
    );

    await expect(unit(root)).toHaveCount(0);
    await expect(root.locator(".gridkit-forms-number-input-affix")).toHaveText(
      "kg",
    );
    await typeInto(quantity(root), "4.5");
    await page.keyboard.press("Tab");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { quantity: 4.5, unit: "kilogram" },
    });
  });

  test("submits the quantity and the unit under the name", async ({
    mount,
  }) => {
    const root = await mount(
      <QuantityInputHarness
        locale="en-US"
        defaultValue={{ quantity: 40, unit: "pcs" }}
        name="stock"
      />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["stock.quantity", "40"],
        ["stock.unit", "pcs"],
      ]),
    );
  });
});

test.describe("QuantityInput: keyboard", () => {
  test("types, chooses a unit and leaves with the keyboard alone, committing once", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <QuantityInputHarness locale="en-US" defaultUnit="pcs" />,
    );

    await quantity(root).focus();
    await page.keyboard.type("8");
    await page.keyboard.press("Tab");
    await expect(unit(root)).toBeFocused();
    await page.keyboard.press("Alt+ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(unit(root)).toHaveText("kg");
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "Next" })).toBeFocused();
    const commits = await eventsOf(root, "onCommit");
    expect(commits).toHaveLength(1);
    expect(commits[0]).toMatchObject({
      value: { quantity: 8, unit: "kg" },
      trigger: "tab",
    });
    const changes = await eventsOf(root, "onChange");
    expect(changes.map((change) => change.changedPart)).toEqual([
      "quantity",
      "unit",
    ]);
  });
});

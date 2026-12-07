import type { MountResult } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { FormsPlayground } from "../src/forms/FormsPlayground";
import { expectNoAxeViolations, FORMS_SCOPE } from "./support/axe";
import { expect, test } from "./support/coverage";
import { typeInto } from "./support/forms/typeInto";

/** Mounts the forms page and switches it to the number view. */
async function numberView(
  mount: (component: React.JSX.Element) => Promise<MountResult>,
  page: Page,
) {
  const root = await mount(<FormsPlayground />);
  const controls = root.getByLabel("Page controls");
  await controls.getByLabel("View").selectOption("numbers");
  await expect(page).toHaveURL(/[?&]view=numbers/);
  const form = root.getByRole("form", { name: "Purchase order line" });
  await expect(form).toBeVisible();
  return { root, controls, form };
}

test.describe("forms playground: number view", () => {
  test("shows every number and mask input in one form, logs their events and follows the page controls", async ({
    mount,
    page,
  }) => {
    const { root, controls, form } = await numberView(mount, page);
    const rows = root
      .getByRole("table", { name: "Event log" })
      .locator("tbody tr");

    await expect(
      root.getByRole("form", { name: "Customer order" }),
    ).toHaveCount(0);
    await expect(form.locator(".gridkit-forms-layout")).toHaveCount(1);
    for (const selector of [
      ".gridkit-forms-number-input",
      ".gridkit-forms-percent-input",
      ".gridkit-forms-amount-input",
      ".gridkit-forms-quantity-input",
      ".gridkit-forms-number-range-input",
      ".gridkit-forms-masked-input",
    ]) {
      await expect(form.locator(selector).first()).toBeVisible();
    }

    const shipping = form.getByRole("spinbutton", {
      name: "Shipping Amount",
    });
    await typeInto(shipping, "4.5");
    await expect(
      rows.filter({ hasText: "onChange: Shipping" }).first(),
    ).toBeVisible();

    await controls.getByLabel("Locale").selectOption("de-DE");
    await expect(
      form.getByRole("spinbutton", { name: "Unit price Amount" }),
    ).toHaveValue("24,90");

    await controls.getByLabel("Right to left").check();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await controls.getByLabel("Disabled").check();
    await expect(
      form.getByRole("combobox", { name: "Unit price Currency" }),
    ).toBeDisabled();

    await controls.getByLabel("View").selectOption("sections");
    await expect(
      root.getByRole("form", { name: "Customer order" }),
    ).toBeVisible();
  });

  test("submits each amount and quantity as its two parts", async ({
    mount,
    page,
  }) => {
    const { root, form } = await numberView(mount, page);
    const rows = root
      .getByRole("table", { name: "Event log" })
      .locator("tbody tr");

    await form.getByRole("button", { name: "Save line" }).click();

    const submit = rows.filter({ hasText: "onSubmit" });
    await expect(submit).toHaveCount(1);
    await expect(submit).toContainText('"price.amount":["24.9"]');
    await expect(submit).toContainText('"price.currency":["EUR"]');
    await expect(submit).toContainText('"stock.unit":["pcs"]');
  });

  for (const scheme of ["light", "dark"]) {
    test(`an axe scan of the number view finds no violations in the ${scheme} scheme`, async ({
      mount,
      page,
    }) => {
      const { controls } = await numberView(mount, page);
      await controls.getByLabel("Colour scheme").selectOption(scheme);
      // The forms page sets its own background; the test page has none.
      await page.addStyleTag({
        content:
          "body { color: var(--gridkit-fg); background-color: var(--gridkit-surface); }",
      });

      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  }
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import FormsScopeHarness from "./support/forms/FormsScopeHarness";
import { typeInto } from "./support/forms/typeInto";

function menu(page: Page) {
  return page.getByRole("dialog", { name: "Menu" });
}

function filter(page: Page) {
  return menu(page).getByRole("textbox", { name: "Filter" });
}

test.describe("FormsScope", () => {
  test("keeps its inputs editable inside a read-only form", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FormsScopeHarness readOnly />);
    await expect(
      root.getByRole("textbox", { name: "Name" }),
    ).not.toBeEditable();
    await expect(filter(page)).toBeEditable();

    await typeInto(filter(page), "Ada");
    await expect(filter(page)).toHaveValue("Ada");
  });

  test("leaves an input outside one read-only, as a form's own", async ({
    mount,
    page,
  }) => {
    await mount(<FormsScopeHarness readOnly scoped={false} />);
    await expect(filter(page)).not.toBeEditable();
  });

  test("keeps its inputs out of the form's submit", async ({ mount, page }) => {
    const root = await mount(<FormsScopeHarness />);
    await root.getByRole("button", { name: "Save" }).click();

    await expect(root.getByRole("status", { name: "Submitted" })).toHaveText(
      "1",
    );
    await expect(filter(page)).toHaveAccessibleDescription("");
    await expect(filter(page)).not.toHaveAttribute("aria-invalid", "true");
  });

  test("a form reveals an input outside one on a submit", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FormsScopeHarness scoped={false} />);
    await root.getByRole("button", { name: "Save" }).click();
    await expect(filter(page)).toHaveAttribute("aria-invalid", "true");
  });

  test("takes the density from above and the form's layout from no one", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FormsScopeHarness />);
    const name = root.locator(".gridkit-forms-field");
    const scoped = menu(page).locator(".gridkit-forms-field");

    await expect(name).toHaveClass(/\bis-compact\b/);
    await expect(name).toHaveClass(/\bis-label-start\b/);
    await expect(name).toContainText("optional");

    await expect(scoped).toHaveClass(/\bis-compact\b/);
    await expect(scoped).toHaveClass(/\bis-label-top\b/);
    await expect(scoped).not.toContainText("optional");
  });

  test("marks its control boxes embedded when asked", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FormsScopeHarness embedded />);
    await expect(root.locator(".gridkit-forms-control")).not.toHaveClass(
      /\bis-embedded\b/,
    );
    await expect(menu(page).locator(".gridkit-forms-control")).toHaveClass(
      /\bis-embedded\b/,
    );
  });

  test("leaves its control boxes unmarked by default", async ({
    mount,
    page,
  }) => {
    await mount(<FormsScopeHarness />);
    await expect(menu(page).locator(".gridkit-forms-control")).not.toHaveClass(
      /\bis-embedded\b/,
    );
  });
});

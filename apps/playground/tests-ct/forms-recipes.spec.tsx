// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { FormLibrariesPlayground } from "../src/formLibraries/FormLibrariesPlayground";
import { expect, test } from "./support/coverage";
import { typeInto } from "./support/forms/typeInto";

/**
 * Mounts the form libraries page showing the demo `?demo=` names alone,
 * so a popup opens without the page scrolling to it first.
 */
async function mountDemo(
  mount: (component: React.JSX.Element) => Promise<MountResult>,
  page: Page,
  demo: string,
) {
  await page.evaluate((id) => {
    window.history.replaceState(null, "", `?demo=${id}`);
  }, demo);
  return mount(<FormLibrariesPlayground />);
}

/** The form libraries page's form named `name`. */
function form(root: MountResult, name: string) {
  return root.getByRole("form", { name, exact: true });
}

test.describe("the field arrays recipe", () => {
  test("adds, moves and removes order lines, each keeping its value", async ({
    mount,
    page,
  }) => {
    const root = await mountDemo(mount, page, "field-arrays");
    const lines = form(root, "Order lines");

    await lines.getByRole("button", { name: "Add a line" }).click();
    await expect(lines.getByRole("group", { name: /^Line / })).toHaveCount(2);
    await typeInto(
      lines.getByRole("spinbutton", { name: "Quantity 2", exact: true }),
      "7",
    );

    await lines
      .getByRole("group", { name: "Line 2" })
      .getByRole("button", { name: "Move up" })
      .click();
    await expect(
      lines.getByRole("spinbutton", { name: "Quantity 1", exact: true }),
    ).toHaveValue("7");
    await expect(
      lines.getByRole("spinbutton", { name: "Quantity 2", exact: true }),
    ).toHaveValue("");

    await lines
      .getByRole("group", { name: "Line 2" })
      .getByRole("button", { name: "Remove" })
      .click();
    await expect(lines.getByRole("group", { name: /^Line / })).toHaveCount(1);
    await expect(
      lines.getByRole("spinbutton", { name: "Quantity 1", exact: true }),
    ).toHaveValue("7");
  });

  test("submits every line, and a line left empty refuses the submit", async ({
    mount,
    page,
  }) => {
    const root = await mountDemo(mount, page, "field-arrays");
    const lines = form(root, "Order lines");

    await lines.getByRole("combobox", { name: "Product 1" }).click();
    await page.getByRole("option", { name: "Nut", exact: true }).click();
    await typeInto(
      lines.getByRole("spinbutton", { name: "Quantity 1", exact: true }),
      "3",
    );
    await lines.getByRole("button", { name: "Add a line" }).click();
    await lines.getByRole("button", { name: "Save" }).click();

    await expect(
      lines.getByRole("combobox", { name: "Product 2" }),
    ).toBeFocused();
    await expect(
      lines.getByRole("region", { name: "Problems with the order lines" }),
    ).toContainText("Choose a product");
    await expect(root.getByLabel("Submitted lines")).toHaveText("Nothing yet");

    await lines
      .getByRole("group", { name: "Line 2" })
      .getByRole("button", { name: "Remove" })
      .click();
    await lines.getByRole("button", { name: "Save" }).click();
    await expect(root.getByLabel("Submitted lines")).toContainText(
      '"product": "nut"',
    );
    await expect(root.getByLabel("Submitted lines")).toContainText(
      '"quantity": 3',
    );
  });
});

test.describe("the server errors recipe", () => {
  test("puts the server's field error on its field and in the summary", async ({
    mount,
    page,
  }) => {
    const root = await mountDemo(mount, page, "server-errors");
    const order = form(root, "Order sent to a server");
    const quantity = order.getByRole("spinbutton", {
      name: "Quantity",
      exact: true,
    });

    await typeInto(order.getByRole("textbox", { name: "Customer" }), "Acme");
    await typeInto(quantity, "20");
    await order.getByRole("button", { name: "Save" }).focus();
    await order.getByRole("button", { name: "Save" }).click();

    await expect(quantity).toBeFocused();
    await expect(
      order.locator(".gridkit-forms-message-text", {
        hasText: "Only 12 left in stock",
      }),
    ).toBeVisible();
    await expect(
      order.getByRole("region", {
        name: "Problems with the order sent to a server",
      }),
    ).toContainText("Quantity: Only 12 left in stock");
    await expect(root.getByLabel("Saved order")).toHaveText("Nothing yet");

    await quantity.fill("");
    await typeInto(quantity, "5");
    await expect(
      order.getByRole("region", {
        name: "Problems with the order sent to a server",
      }),
    ).toHaveCount(0);
    await order.getByRole("button", { name: "Save" }).focus();
    await order.getByRole("button", { name: "Save" }).click();
    await expect(root.getByLabel("Saved order")).toContainText('"quantity": 5');
  });

  test("shows the server's error for the whole order above the form", async ({
    mount,
    page,
  }) => {
    const root = await mountDemo(mount, page, "server-errors");
    const order = form(root, "Order sent to a server");

    await typeInto(
      order.getByRole("textbox", { name: "Customer" }),
      "Closed Ltd",
    );
    await typeInto(
      order.getByRole("spinbutton", { name: "Quantity", exact: true }),
      "2",
    );
    await order.getByRole("button", { name: "Save" }).focus();
    await order.getByRole("button", { name: "Save" }).click();

    await expect(order.getByRole("alert")).toHaveText(
      "The customer's account is closed",
    );
    await expect(root.getByLabel("Saved order")).toHaveText("Nothing yet");
  });
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator, Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { OrdersApp } from "../src/app/OrdersApp";
import type { Order } from "../src/app/orders";
import { VIEW_STORAGE_KEY } from "../src/app/savedView";
import { seedOrders } from "../src/app/seedOrders";
import { expect, test } from "./support/coverage";
import { typeInto } from "./support/forms/typeInto";

/** The order every test opens: one of the seed's, with a discount and a delivery date. */
const ORDER_ID = "SO-1200";

function seeded(orderId: string): Order {
  const order = seedOrders.find((entry) => entry.id === orderId);
  if (order === undefined) {
    throw new Error(`No seeded order ${orderId}`);
  }
  return order;
}

function euros(locale: string, value: number | null): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(value ?? 0);
}

function mediumDate(locale: string, date: string | null): string {
  const [year, month, day] = (date ?? "").split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
    new Date(year ?? 0, (month ?? 1) - 1, day ?? 1),
  );
}

function grid(root: MountResult): Locator {
  return root.getByRole("grid", { name: "Orders" });
}

function search(root: MountResult): Locator {
  return root.getByRole("searchbox", { name: "Search" });
}

/** The grid's body rows. */
function bodyRows(root: MountResult): Locator {
  return grid(root).locator("tbody tr");
}

function rowOf(root: MountResult, orderId: string): Locator {
  return bodyRows(root).filter({ hasText: orderId });
}

function panel(root: MountResult): Locator {
  return root.getByRole("complementary");
}

function orderForm(root: MountResult, orderId: string): Locator {
  return root.getByRole("form", { name: `Order ${orderId}` });
}

/** Mounts the page with no saved view, its body coloured as app.html's stylesheet colours it. */
async function mountApp(
  mount: (component: React.JSX.Element) => Promise<MountResult>,
  page: Page,
  { keepView = false } = {},
): Promise<MountResult> {
  if (!keepView) {
    await page.evaluate((key) => {
      localStorage.removeItem(key);
    }, VIEW_STORAGE_KEY);
  }
  return mount(
    <div
      style={{
        color: "var(--gridkit-fg)",
        backgroundColor: "var(--gridkit-surface)",
      }}
    >
      <OrdersApp />
    </div>,
  );
}

/** Searches for one order and chooses its row. */
async function chooseOrder(root: MountResult, orderId: string): Promise<void> {
  await typeInto(search(root), orderId);
  await search(root).press("Enter");
  await expect(bodyRows(root)).toHaveCount(1);
  await rowOf(root, orderId).getByRole("gridcell").first().click();
  await expect(
    panel(root).getByRole("heading", { name: `Order ${orderId}` }),
  ).toBeVisible();
}

/** Chooses the order and opens it for editing. */
async function editOrder(root: MountResult, orderId: string): Promise<Locator> {
  await chooseOrder(root, orderId);
  const form = orderForm(root, orderId);
  await form.getByRole("button", { name: "Edit" }).click();
  await expect(form.getByRole("button", { name: "Save" })).toBeVisible();
  return form;
}

/** Empties a forms control, then types `text` into it. */
async function retype(control: Locator, text: string): Promise<void> {
  await control.click();
  await control.press("ControlOrMeta+a");
  await control.press("Delete");
  if (text !== "") {
    await control.pressSequentially(text);
  }
}

test.describe("the orders back office", () => {
  test("the search and a status checklist narrow the rows", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const footer = grid(root).locator("tfoot");
    await expect(footer).toContainText(String(seedOrders.length));

    const customer = seeded(ORDER_ID).customer ?? "";
    await typeInto(search(root), customer);
    await search(root).press("Enter");
    const matching = seedOrders.filter((order) => order.customer === customer);
    await expect(footer).toContainText(String(matching.length));
    for (const text of await bodyRows(root).allTextContents()) {
      expect(text).toContain(customer);
    }

    await search(root).press("Escape");
    await expect(footer).toContainText(String(seedOrders.length));
    await root
      .getByRole("columnheader", { name: "Status", exact: true })
      .locator(".gridkit-header-filter-toggle")
      .click();
    const filterMenu = page.getByRole("dialog", { name: "Status filter" });
    await filterMenu.getByRole("checkbox", { name: "Select all" }).click();
    await filterMenu
      .getByRole("listbox", { name: "Values" })
      .getByRole("option", { name: /^Cancelled/ })
      .click();
    await filterMenu.getByRole("button", { name: "OK", exact: true }).click();
    const cancelled = seedOrders.filter(
      (order) => order.status === "cancelled",
    );
    await expect(footer).toContainText(String(cancelled.length));
    for (const text of await bodyRows(root).allTextContents()) {
      expect(text).toContain("Cancelled");
    }
  });

  test("choosing a row shows the order in the panel, read-only", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const order = seeded(ORDER_ID);
    await chooseOrder(root, ORDER_ID);
    const form = orderForm(root, ORDER_ID);
    await expect(rowOf(root, ORDER_ID)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(form).toContainText(order.customer ?? "");
    await expect(form).toContainText(euros("en-US", order.unitPrice));
    await expect(form).toContainText(euros("en-US", order.total));
    await expect(form).toContainText(mediumDate("en-US", order.ordered));
    await expect(form.getByRole("spinbutton")).toHaveCount(0);
  });

  test("a saved edit reaches the grid's row", async ({ mount, page }) => {
    const root = await mountApp(mount, page);
    const order = seeded(ORDER_ID);
    const form = await editOrder(root, ORDER_ID);
    await retype(
      form.getByRole("spinbutton", { name: "Quantity", exact: true }),
      "3",
    );
    await form.getByRole("button", { name: "Save" }).click();
    await expect(panel(root).getByText("Saving the order…")).toBeVisible();
    await expect(form.getByRole("button", { name: "Edit" })).toBeVisible();
    const total =
      Math.round(
        3 * (order.unitPrice ?? 0) * (1 - (order.discount ?? 0)) * 100,
      ) / 100;
    await expect(rowOf(root, ORDER_ID)).toContainText(euros("en-US", total));
    await expect(form).toContainText(euros("en-US", total));
  });

  test("an empty or invalid field refuses the save", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const form = await editOrder(root, ORDER_ID);
    const quantity = form.getByRole("spinbutton", {
      name: "Quantity",
      exact: true,
    });
    await retype(quantity, "");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(
      root.getByRole("region", { name: "Problems with this order" }),
    ).toBeVisible();
    await expect(form.getByText("Enter a value").first()).toBeVisible();
    await expect(form.getByRole("button", { name: "Save" })).toBeVisible();

    await retype(quantity, "0");
    await quantity.press("Tab");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(
      form.getByText("Order at least one whole unit").first(),
    ).toBeVisible();
    await expect(form.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(panel(root).getByText("Saving the order…")).toHaveCount(0);
  });

  test("an order over the customer's credit limit warns and still saves", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const form = await editOrder(root, ORDER_ID);
    const quantity = form.getByRole("spinbutton", {
      name: "Quantity",
      exact: true,
    });
    await retype(quantity, "999");
    await quantity.press("Tab");
    const warning = form.locator(".gridkit-forms-message.is-warning").first();
    await expect(warning).toContainText("passes the customer's credit limit");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(rowOf(root, ORDER_ID)).toContainText("999");
  });

  test("German formats the grid's cells and the form's values", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const order = seeded(ORDER_ID);
    await chooseOrder(root, ORDER_ID);
    await root.getByRole("radio", { name: "Deutsch" }).click();
    const row = rowOf(root, ORDER_ID);
    await expect(row).toContainText(euros("de-DE", order.total));
    await expect(row).toContainText(mediumDate("de-DE", order.ordered));
    const form = orderForm(root, ORDER_ID);
    await expect(form).toContainText(euros("de-DE", order.unitPrice));
    await expect(form).toContainText(mediumDate("de-DE", order.ordered));

    await form.getByRole("button", { name: "Edit" }).click();
    const price = form.getByRole("spinbutton", {
      name: "Unit price",
      exact: true,
    });
    await expect(price).toHaveValue(
      new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2 }).format(
        order.unitPrice ?? 0,
      ),
    );
  });

  test("a new order is created at the top, and a deleted one leaves the grid", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    await root.getByRole("button", { name: "New order", exact: true }).click();
    const form = root.getByRole("form", { name: "New order" });
    await typeInto(form.getByRole("combobox", { name: "Customer" }), "C-0042");
    await form.getByRole("combobox", { name: "Customer" }).press("Tab");
    await expect(form).toContainText("Balkan Logistics LLC");
    // Chosen from the keyboard: a click on the list would scroll the page
    // to it, and the list closes as the page scrolls.
    const productBox = form.getByRole("combobox", { name: "Product" });
    await productBox.focus();
    await page.keyboard.type("Desk l");
    await page.keyboard.press("Enter");
    await expect(productBox).toHaveText("Desk lamp");
    await typeInto(
      form.getByRole("spinbutton", { name: "Unit price", exact: true }),
      "45.90",
    );
    await form.getByRole("button", { name: "Create order" }).click();

    const created = `SO-${String(1001 + seedOrders.length)}`;
    await expect(
      panel(root).getByRole("heading", { name: `Order ${created}` }),
    ).toBeVisible();
    await expect(bodyRows(root).first()).toContainText(created);
    await expect(bodyRows(root).first()).toHaveAttribute(
      "aria-selected",
      "true",
    );

    const deleteButton = orderForm(root, created).getByRole("button", {
      name: "Delete",
      exact: true,
    });
    await deleteButton.press("Enter");
    await expect(
      root.getByRole("button", { name: "Delete order" }),
    ).toBeFocused();
    await root.getByRole("button", { name: "Keep it" }).click();
    await expect(deleteButton).toBeFocused();

    await deleteButton.click();
    await root.getByRole("button", { name: "Delete order" }).click();
    await expect(rowOf(root, created)).toHaveCount(0);
    await expect(
      panel(root).getByRole("heading", { name: "Order details" }),
    ).toBeVisible();
  });

  test("the view outlives a reload, until Reset view", async ({
    mount,
    page,
  }) => {
    let root = await mountApp(mount, page);
    await typeInto(search(root), "Cancelled");
    await search(root).press("Enter");
    await root.getByRole("button", { name: "By status", exact: true }).click();
    await expect(
      root.getByRole("button", { name: "By status", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    await root.unmount();
    root = await mountApp(mount, page, { keepView: true });
    await expect(search(root)).toHaveValue("Cancelled");
    await expect(
      root.getByRole("button", { name: "By status", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    await root.getByRole("button", { name: "Reset view", exact: true }).click();
    await expect(search(root)).toHaveValue("");
    await expect(
      root.getByRole("button", { name: "By status", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(
      await page.evaluate((key) => localStorage.getItem(key), VIEW_STORAGE_KEY),
    ).toBeNull();
  });

  test("unsaved changes ask before another row, a new order or Close takes their place", async ({
    mount,
    page,
  }) => {
    const root = await mountApp(mount, page);
    const discardQuestion = root.getByRole("alertdialog", {
      name: "This order has changes that aren't saved. Discard them?",
    });
    await expect(bodyRows(root)).toHaveCount(15);
    const [first = "", second = ""] = (
      await bodyRows(root).locator("td:first-child").allTextContents()
    ).map((text) => text.trim());

    // An edit with nothing changed leaves without asking.
    await rowOf(root, first).getByRole("gridcell").first().click();
    await orderForm(root, first).getByRole("button", { name: "Edit" }).click();
    await rowOf(root, second).getByRole("gridcell").first().click();
    await expect(
      panel(root).getByRole("heading", { name: `Order ${second}` }),
    ).toBeVisible();
    await expect(discardQuestion).toHaveCount(0);

    const form = orderForm(root, second);
    await form.getByRole("button", { name: "Edit" }).click();
    const quantity = form.getByRole("spinbutton", {
      name: "Quantity",
      exact: true,
    });
    await retype(quantity, "77");
    await quantity.press("Tab");

    await rowOf(root, first).getByRole("gridcell").first().click();
    await expect(discardQuestion).toBeVisible();
    await expect(
      discardQuestion.getByRole("button", { name: "Discard changes" }),
    ).toBeFocused();
    await expect(rowOf(root, second)).toHaveAttribute("aria-selected", "true");
    await discardQuestion.getByRole("button", { name: "Keep editing" }).click();
    await expect(discardQuestion).toHaveCount(0);
    await expect(quantity).toHaveValue("77");
    await expect(
      rowOf(root, first).getByRole("gridcell").first(),
    ).toBeFocused();

    // Asked with focus still in the field, as no click moved it.
    await quantity.focus();
    await panel(root)
      .getByRole("button", { name: "Close" })
      .dispatchEvent("click");
    await expect(discardQuestion).toBeVisible();
    await discardQuestion.getByRole("button", { name: "Keep editing" }).click();
    await expect(quantity).toBeFocused();

    await root.getByRole("button", { name: "New order", exact: true }).click();
    await expect(discardQuestion).toBeVisible();
    await discardQuestion
      .getByRole("button", { name: "Discard changes" })
      .click();
    const created = root.getByRole("form", { name: "New order" });
    await expect(created).toBeVisible();
    await expect(rowOf(root, second)).not.toContainText("77");

    await typeInto(
      created.getByRole("spinbutton", { name: "Unit price", exact: true }),
      "10",
    );
    await created
      .getByRole("spinbutton", { name: "Unit price", exact: true })
      .press("Tab");
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(discardQuestion).toBeVisible();
    await discardQuestion
      .getByRole("button", { name: "Discard changes" })
      .click();
    await expect(
      panel(root).getByRole("heading", { name: "Order details" }),
    ).toBeVisible();
  });

  test("the language and colour scheme come from the URL and stay in it", async ({
    mount,
    page,
  }) => {
    await page.evaluate(() => {
      window.history.replaceState(null, "", "?locale=de-DE&scheme=dark");
    });
    const root = await mountApp(mount, page);
    const order = seeded(ORDER_ID);
    await expect(root.getByRole("radio", { name: "Deutsch" })).toBeChecked();
    await expect(root.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect(page.locator("html")).toContainClass("gridkit-dark");
    await expect(page.locator("html")).toHaveAttribute("lang", "de-DE");
    await chooseOrder(root, ORDER_ID);
    await expect(rowOf(root, ORDER_ID)).toContainText(
      euros("de-DE", order.total),
    );

    await root.getByRole("radio", { name: "English (US)" }).click();
    await root.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).toContainClass("gridkit-light");
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(rowOf(root, ORDER_ID)).toContainText(
      euros("en-US", order.total),
    );
    expect(await page.evaluate(() => window.location.search)).toBe(
      "?scheme=light",
    );
  });
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator, Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { SharedFieldsDemo } from "../src/demos/SharedFieldsDemo";
import { expectNoAxeViolations, FORMS_SCOPE } from "./support/axe";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import SharedFieldsForm from "./support/SharedFieldsForm";
import SharedFieldsGrid from "./support/SharedFieldsGrid";

function header(root: MountResult, name: string): Locator {
  return root.getByRole("columnheader", { name, exact: true });
}

function customers(root: MountResult): Promise<string[]> {
  return root.locator("tbody tr td:nth-child(1)").allTextContents();
}

/** A column's filter menu, which renders into `document.body`, outside `root`. */
async function openFilterMenu(
  root: MountResult,
  page: Page,
  columnName: string,
): Promise<Locator> {
  await header(root, columnName)
    .locator(".gridkit-header-filter-toggle")
    .click();
  const filterMenu = page.getByRole("dialog", { name: `${columnName} filter` });
  await expect(filterMenu).toBeVisible();
  return filterMenu;
}

/** Replaces a forms text field's text, then leaves it, which commits it. */
async function retype(control: Locator, text: string): Promise<void> {
  await control.click();
  await control.press("ControlOrMeta+a");
  await control.press("Backspace");
  if (text !== "") {
    await control.pressSequentially(text);
  }
  await control.press("Tab");
}

for (const [columns, name] of [
  ["spread", "spread from a shared definition"],
  ["handWritten", "written out by hand"],
] as const) {
  test(`a column ${name} formats, sorts and filters by its definition`, async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <SharedFieldsGrid columns={columns} filterMenu={{ ui: "excel" }} />,
    );

    await expect(root.locator("tbody tr").first().locator("td")).toHaveText([
      "Anna",
      "€1,234.50",
      "On its way",
    ]);

    const status = header(root, "Status");
    await status.locator(".gridkit-header-sort-toggle").click();
    await expect(status).toHaveAttribute("aria-sort", "ascending");
    expect(await customers(root)).toEqual(["Ben", "Dev", "Cleo", "Anna"]);
    await status.locator(".gridkit-header-sort-toggle").click();
    await expect(status).toHaveAttribute("aria-sort", "descending");
    expect(await customers(root)).toEqual(["Anna", "Cleo", "Ben", "Dev"]);

    const filterMenu = await openFilterMenu(root, page, "Status");
    const checklist = filterMenu.getByRole("listbox", { name: "Values" });
    await expect(checklist.getByRole("option")).toHaveText([
      "Awaiting payment",
      "Paid",
      "On its way",
    ]);
    await filterMenu
      .getByRole("button", { name: "Text filters", exact: true })
      .click();
    const conditions = page.getByRole("menu", { name: "Text filters" });
    await expect(conditions.getByRole("menuitem")).toHaveText([
      "Equals",
      "Does not equal",
      "Is blank",
      "Is not blank",
    ]);
    await page.keyboard.press("Escape");
    await expect(conditions).toHaveCount(0);

    await checklist
      .getByRole("option", { name: "Awaiting payment", exact: true })
      .click();
    await filterMenu.getByRole("button", { name: "OK", exact: true }).click();
    await expect(filterMenu).toHaveCount(0);
    expect(await customers(root)).toEqual(["Anna", "Cleo"]);
  });
}

test.describe("a form drawn from the same definitions", () => {
  function orderForm(root: MountResult): Locator {
    return root.getByRole("form", { name: "Order" });
  }

  /** What a date or time input's segments show, in order. */
  function segmentTexts(group: Locator): Promise<string[]> {
    return group
      .locator("input[data-gridkit-forms-segment]")
      .evaluateAll((inputs) =>
        inputs.map((input) => (input as HTMLInputElement).value),
      );
  }

  test("draws the input each definition's type picks, holding the row's value", async ({
    mount,
  }) => {
    const root = await mount(<SharedFieldsForm />);
    const form = orderForm(root);

    await expect(form.getByRole("textbox", { name: "Customer" })).toHaveValue(
      "Anna",
    );
    const price = form.getByRole("spinbutton", { name: "Price" });
    await expect(price).toHaveValue("1,234.50");
    await expect(price).toHaveAttribute("aria-valuetext", "€1,234.50");
    await expect(form.getByRole("combobox", { name: "Status" })).toContainText(
      "On its way",
    );
    await expect(
      form.getByRole("spinbutton", { name: "Discount" }),
    ).toHaveAttribute("aria-valuetext", "10%");
    expect(
      await segmentTexts(form.getByRole("group", { name: "Due" })),
    ).toEqual(["03", "14", "2026"]);
    expect(
      await segmentTexts(form.getByRole("group", { name: "Placed" })),
    ).toEqual(["03", "01", "2026", "9", "30", "AM"]);
    await expect(
      form.getByRole("checkbox", { name: "Gift wrap" }),
    ).toBeChecked();
    for (const input of [
      "text-input",
      "select",
      "percent-input",
      "date-input",
      "date-time-input",
      "checkbox",
    ]) {
      await expect(form.locator(`.gridkit-forms-${input}`)).toHaveCount(1);
    }
    await expect(form.locator(".gridkit-forms-field.is-required")).toHaveCount(
      2,
    );

    await form.getByRole("button", { name: "Save" }).click();
    await expect(root.getByRole("status", { name: "Submitted" })).toHaveText(
      "customer=Anna&price=1234.5&status=shipped&discount=0.1&due=2026-03-14&placed=2026-03-01T09:30:00.000Z&giftWrap=true",
    );
  });

  test("refuses what the definition's required and validate refuse", async ({
    mount,
  }) => {
    const root = await mount(<SharedFieldsForm />);
    const form = orderForm(root);
    const customer = form.getByRole("textbox", { name: "Customer" });
    const price = form.getByRole("spinbutton", { name: "Price" });

    await retype(customer, "");
    await expect(customer).toHaveAccessibleDescription("Error: Enter a value");
    await retype(price, "-5");
    await expect(price).toHaveAccessibleDescription(
      "Error: A price cannot be negative",
    );

    await form.getByRole("button", { name: "Save" }).click();
    await expect(root.getByRole("status", { name: "Submitted" })).toHaveText(
      "",
    );
  });

  for (const palette of ["gridkit-light", "gridkit-dark"]) {
    test(`an axe scan of the form, its messages showing, finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          <SharedFieldsForm />
        </div>,
      );
      await retype(
        orderForm(root).getByRole("spinbutton", { name: "Price" }),
        "-5",
      );
      await expect(
        orderForm(root).getByText("A price cannot be negative"),
      ).toBeVisible();
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  }
});

test.describe("the shared fields demo", () => {
  test("edits the selected order in a form and saves it back to its row", async ({
    mount,
  }) => {
    const root = await mountGrid(mount, <SharedFieldsDemo />, { width: 1000 });
    const edit = root.getByRole("complementary", { name: "Edit order" });
    await expect(edit).toHaveText("Select an order to edit it.");

    const bensRow = root.getByRole("row").filter({ hasText: "Ben" });
    await bensRow.getByRole("gridcell", { name: "A-2" }).click();
    const form = edit.getByRole("form", { name: "Order A-2" });
    const customer = form.getByRole("textbox", { name: "Customer" });
    await expect(customer).toHaveValue("Ben");
    await expect(form.getByRole("combobox", { name: "Status" })).toContainText(
      "Awaiting payment",
    );

    await retype(customer, "Bea");
    await retype(form.getByRole("spinbutton", { name: "Price" }), "99");
    await form.getByRole("checkbox", { name: "Gift wrap" }).check();
    await form.getByRole("button", { name: "Save order A-2" }).click();

    const beasRow = root.getByRole("row").filter({ hasText: "A-2" });
    await expect(beasRow.getByRole("gridcell")).toHaveText([
      "A-2",
      "Bea",
      "€99.00",
      "Awaiting payment",
      "",
      "Mar 20, 2026",
      "Mar 2, 2026, 2:00 PM",
      "true",
    ]);
  });

  /** Anna's price as German writes it, with the no-break space `Intl` puts before the sign. */
  const GERMAN_PRICE = /^1\.234,50\s€$/;

  test("the locale switch changes how the cells print and the price filter reads", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(mount, <SharedFieldsDemo />, { width: 1000 });
    const annasRow = root.getByRole("row").filter({ hasText: "Anna" });
    const annasPrice = annasRow.getByRole("gridcell").nth(2);
    await expect(annasPrice).toHaveText("€1,234.50");

    await root
      .getByRole("radiogroup", { name: "Locale" })
      .getByRole("radio", { name: "Deutsch" })
      .click();
    await expect(annasPrice).toHaveText("1.234,50 €");
    await expect(annasRow.getByRole("gridcell").nth(5)).toHaveText(
      "14.03.2026",
    );

    // A currency box types its decimals in place, so "," moves to them and
    // the box shows the euro's two digits while it has focus.
    let filterMenu = await openFilterMenu(root, page, "Price");
    let value = filterMenu.getByRole("spinbutton", { name: "Value" }).first();
    await value.click();
    await value.pressSequentially("1234,5");
    await expect(value).toHaveValue("1234,50");
    await filterMenu.getByRole("button", { name: "OK", exact: true }).click();
    await expect(filterMenu).toHaveCount(0);
    await expect(root.locator("tbody tr")).toHaveCount(1);
    await expect(annasPrice).toHaveText("1.234,50 €");

    filterMenu = await openFilterMenu(root, page, "Price");
    value = filterMenu.getByRole("spinbutton", { name: "Value" }).first();
    await expect(value).toHaveAttribute("aria-valuetext", GERMAN_PRICE);
    await filterMenu
      .getByRole("button", { name: "Cancel", exact: true })
      .click();

    await annasRow.getByRole("gridcell", { name: "A-1" }).click();
    await expect(
      root
        .getByRole("form", { name: "Order A-1" })
        .getByRole("spinbutton", { name: "Price" }),
    ).toHaveAttribute("aria-valuetext", GERMAN_PRICE);
  });
});

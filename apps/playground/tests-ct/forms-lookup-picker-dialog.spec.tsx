// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupPickerHarness from "./support/forms/LookupPickerHarness";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose Customer" });
}

function row(page: Page, code: string): Locator {
  return dialog(page).getByRole("button", { name: code, exact: true });
}

function hiddenValues(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="customer"]');
}

/** The events logged, as `name source|trigger`. */
async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) =>
    [event.name, event.trigger ?? event.source].join(" "),
  );
}

test.describe("Lookup picker dialog", () => {
  test("F4 opens it with focus in the search field, and Escape cancels it back to the code", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness />);
    await expect(control(root)).toHaveAttribute("aria-keyshortcuts", "F4");
    await control(root).focus();
    await page.keyboard.press("F4");

    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
    await expect(
      dialog(page).getByRole("textbox", { name: "Search" }),
    ).toBeFocused();
    await expect(page.locator(".gridkit-forms-lookup-backdrop")).toHaveCount(1);
    await expect(root.locator(".gridkit-forms-lookup")).toHaveClass(
      /is-picker-open/,
    );

    await page.keyboard.press("Escape");

    await expect(dialog(page)).toBeHidden();
    await expect(control(root)).toBeFocused();
    expect(await eventNames(root)).toEqual([
      "onFocus ",
      "onPickerOpenChange open",
      "onPickerOpenChange close",
    ]);
    const closed = (await loggedEvents(root)).at(-1);
    expect(closed?.source).toBe("cancel");
  });

  test("the button opens it, out of the tab order, and Cancel closes it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness />);
    const button = root.getByRole("button", { name: "Search for Customer" });
    await expect(button).toHaveAttribute("tabindex", "-1");
    await expect(button).toHaveAttribute("aria-haspopup", "dialog");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await control(root).focus();

    await button.click();

    await expect(dialog(page)).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await dialog(page).getByRole("button", { name: "Cancel" }).click();

    await expect(dialog(page)).toBeHidden();
    await expect(control(root)).toBeFocused();
    const events = await loggedEvents(root);
    expect(events.map((event) => event.source)).toContain("button");
    expect(events.at(-1)?.source).toBe("cancel");
  });

  test("typed text carries into the search, and cancelling leaves it uncommitted", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness />);
    await typeInto(control(root), "acm");
    await page.keyboard.press("F4");

    const search = dialog(page).getByRole("textbox", { name: "Search" });
    await expect(search).toHaveValue("acm");
    await expect(page.getByTestId("picker-search")).toHaveText(
      '{"text":"acm"}',
    );
    await search.press("End");
    await search.pressSequentially("e");
    await expect(page.getByTestId("picker-search")).toHaveText(
      '{"text":"acme"}',
    );
    await page.keyboard.press("Escape");

    await expect(control(root)).toHaveValue("acm");
    await expect(control(root)).toBeFocused();
    const names = await eventNames(root);
    expect(names.filter((name) => name.startsWith("onCommit"))).toEqual([]);
    expect(names.filter((name) => name.startsWith("onBlur"))).toEqual([]);
  });

  test("a press on the backdrop does nothing", async ({ mount, page }) => {
    const root = await mount(<LookupPickerHarness />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const search = dialog(page).getByRole("textbox", { name: "Search" });
    await expect(search).toBeFocused();

    await page.mouse.click(5, 5);

    await expect(dialog(page)).toBeVisible();
    await expect(search).toBeFocused();
  });

  test("Tab cycles inside it", async ({ mount, page }) => {
    const root = await mount(<LookupPickerHarness />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const search = dialog(page).getByRole("textbox", { name: "Search" });
    await expect(search).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await expect(
      dialog(page).getByRole("button", { name: "Choose" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(search).toBeFocused();
  });

  test("with one value, Choose waits for a row, then commits it with trigger picker", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const choose = dialog(page).getByRole("button", { name: "Choose" });
    await expect(choose).toHaveAttribute("aria-disabled", "true");
    // Playwright waits for an aria-disabled button to be enabled before a click.
    await choose.dispatchEvent("click");
    await expect(dialog(page)).toBeVisible();

    await row(page, "C-0003").click();
    await expect(row(page, "C-0003")).toHaveAttribute("aria-pressed", "true");
    await expect(choose).not.toHaveAttribute("aria-disabled");
    await choose.click();

    await expect(dialog(page)).toBeHidden();
    await expect(control(root)).toHaveValue("C-0003");
    await expect(control(root)).toBeFocused();
    await expect(hiddenValues(root)).toHaveValue("3");
    const events = await loggedEvents(root);
    const commit = events.find((event) => event.name === "onCommit");
    expect(commit).toMatchObject({ trigger: "picker", source: "picker" });
    expect(events.at(-1)).toMatchObject({
      name: "onPickerOpenChange",
      source: "picker",
    });
  });

  test("a double-click on a row chooses it", async ({ mount, page }) => {
    const root = await mount(<LookupPickerHarness />);
    await root.getByRole("button", { name: "Search for Customer" }).click();

    await row(page, "C-0005").dblclick();

    await expect(dialog(page)).toBeHidden();
    await expect(hiddenValues(root)).toHaveValue("5");
    await expect(control(root)).toBeFocused();
  });

  test("the value is chosen on opening, and Ctrl+Enter chooses it again unchanged", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness defaultValue={2} />);
    await control(root).focus();
    await page.keyboard.press("F4");
    await expect(row(page, "C-0002")).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Control+Enter");

    await expect(dialog(page)).toBeHidden();
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ trigger: "picker", changed: false });
  });

  test("with several values, rows toggle, the strip shows them, a chip unticks one and Ctrl+Enter commits", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness multiple defaultValue={1} />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const strip = dialog(page).getByRole("list", { name: "Chosen records" });
    await expect(strip.getByRole("listitem")).toHaveCount(1);

    await row(page, "C-0004").click();
    await row(page, "C-0006").click();
    await expect(strip.getByRole("listitem")).toHaveCount(3);
    await expect(strip).toContainText("C-0004");
    await strip.getByRole("button", { name: "Remove C-0001" }).click();
    await expect(row(page, "C-0001")).toHaveAttribute("aria-pressed", "false");
    await row(page, "C-0004").click();
    await expect(strip.getByRole("listitem")).toHaveCount(1);

    await dialog(page).getByRole("textbox", { name: "Search" }).focus();
    await page.keyboard.press("Control+Enter");

    await expect(dialog(page)).toBeHidden();
    await expect(hiddenValues(root)).toHaveCount(1);
    await expect(hiddenValues(root)).toHaveValue("6");
    await expect(control(root)).toBeFocused();
  });

  test("with several values, more than maxCount disables Choose and says why", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness multiple maxCount={1} />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const choose = dialog(page).getByRole("button", { name: "Choose" });
    await row(page, "C-0001").click();
    await expect(choose).not.toHaveAttribute("aria-disabled");

    await row(page, "C-0002").click();

    await expect(choose).toHaveAttribute("aria-disabled", "true");
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "Choose no more than 1",
    );
    await page.keyboard.press("Control+Enter");
    await expect(dialog(page)).toBeVisible();
  });

  test("Enter in a search field runs the search now, and ↓ moves to the first row", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness twoFields />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const code = dialog(page).getByRole("textbox", { name: "Code" });
    await expect(code).toBeFocused();
    await expect(
      dialog(page).getByRole("textbox", { name: "Name" }),
    ).toHaveAttribute("placeholder", "Any name");

    await page.keyboard.press("Enter");
    await expect(page.getByTestId("picker-submits")).toHaveText("1");
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("ArrowDown");

    await expect(row(page, "C-0001")).toBeFocused();
  });

  test("without a handle from the content, ↓ moves to the first thing in it that takes focus", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness noHandle />);
    await control(root).focus();
    await page.keyboard.press("F4");

    await page.keyboard.press("ArrowDown");

    await expect(row(page, "C-0001")).toBeFocused();
  });

  test("a list opened in the search area takes the first Escape, and the dialog the next", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness customSearch />);
    await control(root).focus();
    await page.keyboard.press("F4");
    const status = dialog(page).getByRole("combobox", { name: "Status" });
    await status.focus();
    await page.keyboard.press("Alt+ArrowDown");
    const list = page.getByRole("listbox", { name: "Status" });
    await expect(list).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(dialog(page)).toBeVisible();
    await expect(status).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(control(root)).toBeFocused();
  });

  test("a search area of the app's own sets the search", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness customSearch />);
    await control(root).focus();
    await page.keyboard.press("F4");

    await typeInto(
      dialog(page).getByRole("textbox", { name: "Anything" }),
      "nor",
    );

    await expect(page.getByTestId("picker-search")).toHaveText(
      '{"text":"nor"}',
    );
  });

  test("the handle opens it, and the field turning disabled closes it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupPickerHarness />);
    await root.getByRole("button", { name: "Open picker" }).click();
    await expect(dialog(page)).toBeVisible();

    await page.evaluate(() => {
      const disable = [...document.querySelectorAll("button")].find(
        (button) => button.textContent === "Disable",
      );
      disable?.click();
    });

    await expect(dialog(page)).toBeHidden();
    expect((await loggedEvents(root)).at(-1)).toMatchObject({
      name: "onPickerOpenChange",
      source: "disabled",
    });
  });
});

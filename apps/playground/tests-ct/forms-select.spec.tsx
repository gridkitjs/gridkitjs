// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import SelectHarness from "./support/forms/SelectHarness";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Country" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Country" });
}

function option(page: Page, name: string): Locator {
  return page.getByRole("option", { name, exact: true });
}

function hiddenValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="country"]');
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
}

async function eventNames(root: MountResult): Promise<string[]> {
  return (await eventItems(root).allTextContents()).map((text) => text.trim());
}

/**
 * How many events the log holds, to read only those after it: "Clear
 * events" is a press outside the popup, which would close it.
 */
async function eventCount(root: MountResult): Promise<number> {
  return eventItems(root).count();
}

/** The control points at the option named `name` as the active one. */
async function expectActive(
  root: MountResult,
  page: Page,
  name: string,
): Promise<void> {
  const id = await option(page, name).getAttribute("id");
  expect(id).not.toBeNull();
  await expect(control(root)).toHaveAttribute(
    "aria-activedescendant",
    id ?? "",
  );
  await expect(option(page, name)).toHaveAttribute("aria-selected", "true");
}

async function expectNoneActive(root: MountResult): Promise<void> {
  await expect(control(root)).not.toHaveAttribute("aria-activedescendant", /./);
}

async function expectClosed(root: MountResult, page: Page): Promise<void> {
  await expect(control(root)).toHaveAttribute("aria-expanded", "false");
  await expect(listbox(page)).toHaveCount(0);
}

test.describe("Select, select-only", () => {
  test("is a combobox button named by its field, showing the placeholder, then the chosen label", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness placeholder="Pick a country" />);

    await expect(control(root)).toHaveJSProperty("tagName", "BUTTON");
    await expect(control(root)).toHaveAttribute("aria-haspopup", "listbox");
    await expect(control(root)).toHaveAttribute("aria-expanded", "false");
    await expect(control(root)).toHaveText("Pick a country");
    await expect(hiddenValue(root)).toHaveValue("");

    await control(root).click();
    await expect(control(root)).toHaveAttribute("aria-expanded", "true");
    await expect(control(root)).toHaveAttribute(
      "aria-controls",
      (await listbox(page).getAttribute("id")) ?? "",
    );
    await option(page, "France").click();

    await expectClosed(root, page);
    await expect(control(root)).toHaveText("France");
    await expect(control(root)).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("fr");
    await expect(option(page, "France")).toHaveCount(0);
  });

  for (const [key, description] of [
    ["ArrowDown", "↓"],
    ["Alt+ArrowDown", "Alt+↓"],
    ["F4", "F4"],
    ["Enter", "Enter"],
    ["Space", "Space"],
    ["ArrowUp", "↑"],
  ] as const) {
    test(`${description} opens on the first option while nothing is chosen`, async ({
      mount,
      page,
    }) => {
      const root = await mount(<SelectHarness />);
      await control(root).focus();
      await page.keyboard.press(key);
      await expect(listbox(page)).toBeVisible();
      await expectActive(root, page, "Austria");
      await page.keyboard.press("Escape");
      await expectClosed(root, page);
    });

    test(`${description} opens on the chosen option`, async ({
      mount,
      page,
    }) => {
      const root = await mount(<SelectHarness defaultValue="jp" />);
      await control(root).focus();
      await page.keyboard.press(key);
      await expectActive(root, page, "Japan");
      await expect(option(page, "Japan")).toHaveClass(/is-selected/);
    });
  }

  test("Home and End open on the first and the last option", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness defaultValue="fr" />);
    await control(root).focus();
    await page.keyboard.press("End");
    await expectActive(root, page, "Netherlands");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Home");
    await expectActive(root, page, "Austria");
  });

  test("a printable key opens the list on the first match, without choosing it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness />);
    await control(root).focus();
    await page.keyboard.press("g");

    await expect(listbox(page)).toBeVisible();
    await expectActive(root, page, "Germany");
    await expect(hiddenValue(root)).toHaveValue("");
    const opens = (await loggedEvents(root)).filter(
      (event) => event.name === "onOpenChange",
    );
    expect(opens.map((event) => event.source)).toEqual(["typing"]);
  });

  test("the keys move the active option while it is open, skipping disabled ones", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness disabledGermany />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Austria");
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Brazil");
    await page.keyboard.press("End");
    await expectActive(root, page, "Netherlands");
    await page.keyboard.press("ArrowUp");
    await expectActive(root, page, "Mexico");
    await page.keyboard.press("Home");
    await expectActive(root, page, "Austria");
    await page.keyboard.press("PageDown");
    await expect(control(root)).not.toHaveAttribute(
      "aria-activedescendant",
      (await option(page, "Austria").getAttribute("id")) ?? "",
    );
    await page.keyboard.press("PageUp");
    await expectActive(root, page, "Austria");

    // From France, ↓ passes over Germany.
    await page.keyboard.press("f");
    await expectActive(root, page, "France");
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Japan");
    await expect(option(page, "Germany")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test('disabledOptions="focus" lands on a disabled option, which Enter does not choose', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SelectHarness disabledGermany disabledOptions="focus" />,
    );
    await control(root).focus();
    await page.keyboard.press("g");
    await expectActive(root, page, "Germany");
    await page.keyboard.press("Enter");

    await expect(hiddenValue(root)).toHaveValue("");
  });

  for (const [key, description] of [
    ["Enter", "Enter"],
    ["Space", "Space"],
    ["Alt+ArrowUp", "Alt+↑"],
  ] as const) {
    test(`${description} chooses the active option and closes`, async ({
      mount,
      page,
    }) => {
      const root = await mount(<SelectHarness />);
      await control(root).focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press(key);

      await expectClosed(root, page);
      await expect(control(root)).toHaveText("Brazil");
      await expect(control(root)).toBeFocused();
      await expect(hiddenValue(root)).toHaveValue("br");
    });
  }

  test("Escape closes without choosing, then passes on", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness defaultValue="fr" />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");

    await expectClosed(root, page);
    await expect(control(root)).toHaveText("France");
    await expect(control(root)).toBeFocused();
    const closes = (await loggedEvents(root)).filter(
      (event) => event.name === "onOpenChange" && event.trigger === "close",
    );
    expect(closes.map((event) => event.source)).toEqual(["escape"]);
  });

  test("Tab while open chooses the active option and moves on, committing once", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness />);
    await control(root).focus();
    await page.keyboard.press("j");
    await expectActive(root, page, "Japan");
    const before = await eventCount(root);
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    await expect(control(root)).toHaveText("Japan");
    await expectClosed(root, page);
    expect((await eventNames(root)).slice(before)).toEqual([
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker tab",
      "onCommit picker tab",
      "onOpenChange picker close",
      "onBlur",
    ]);
  });

  test("Tab while closed commits and moves on", async ({ mount, page }) => {
    const root = await mount(<SelectHarness defaultValue="fr" />);
    await control(root).focus();
    await clearEvents(root);
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    expect(await eventNames(root)).toEqual([
      "onBeforeCommit typing tab",
      "onCommit typing tab",
      "onBlur",
    ]);
  });

  test("a press on the control toggles the list, and a press outside closes it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness />);
    await control(root).click();
    await expect(listbox(page)).toBeVisible();
    await control(root).click();
    await expectClosed(root, page);
    await control(root).click();
    await root.getByRole("textbox", { name: "Before" }).click();
    await expectClosed(root, page);
  });

  test("a press on the chevron after the clear button opens the list, focusing the control", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness clearable defaultValue="fr" />);
    const chevron = root.locator(".gridkit-forms-select-chevron");
    const clear = root.getByRole("button", { name: "Clear", exact: true });
    const chevronBox = await chevron.boundingBox();
    const clearBox = await clear.boundingBox();
    expect(chevronBox?.x ?? 0).toBeGreaterThan(clearBox?.x ?? 0);

    await chevron.click();
    await expect(listbox(page)).toBeVisible();
    await expect(control(root)).toBeFocused();
    await expectActive(root, page, "France");
    await chevron.click();
    await expectClosed(root, page);
  });

  test("the list is at least as wide as the field's box", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness />);
    await control(root).click();
    const box = await root
      .locator(".gridkit-forms-select .gridkit-forms-control")
      .boundingBox();
    const popup = await page
      .locator(".gridkit-forms-select-popup")
      .boundingBox();
    expect(Math.round(popup?.width ?? 0)).toBeGreaterThanOrEqual(
      Math.round(box?.width ?? 0),
    );
  });

  test("the pointer moves the active option, and a press chooses", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness />);
    await control(root).click();
    await option(page, "Canada").hover();
    await expectActive(root, page, "Canada");
    await option(page, "Canada").click();
    await expect(hiddenValue(root)).toHaveValue("ca");
  });

  test("the event order of a keyboard choice", async ({ mount, page }) => {
    const root = await mount(<SelectHarness defaultValue="fr" />);
    await control(root).focus();
    await clearEvents(root);
    await page.keyboard.press("Alt+ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    expect(await eventNames(root)).toEqual([
      "onOpenChange keyboard open",
      "onHighlightChange open",
      "onHighlightChange keyboard",
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
      "onOpenChange picker close",
    ]);
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    ) as unknown as {
      value: string;
      previousValue: string;
      text: string;
      option: { value: string };
      previousOption: { value: string };
      added: { value: string }[];
      removed: { value: string }[];
    };
    expect(change).toMatchObject({
      value: "de",
      previousValue: "fr",
      text: "Germany",
      option: { value: "de" },
      previousOption: { value: "fr" },
      added: [{ value: "de" }],
      removed: [{ value: "fr" }],
    });
  });

  test("Delete clears a clearable select, as its clear button does", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness clearable defaultValue="fr" />);
    await control(root).focus();
    await page.keyboard.press("Delete");
    await expect(hiddenValue(root)).toHaveValue("");
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ value: null, source: "clear" });
  });

  test("the clear button empties the select and goes", async ({ mount }) => {
    const root = await mount(<SelectHarness clearable defaultValue="jp" />);
    await root.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(hiddenValue(root)).toHaveValue("");
    await expect(
      root.getByRole("button", { name: "Clear", exact: true }),
    ).toHaveCount(0);
    const cleared = (await loggedEvents(root)).filter(
      (event) => event.name === "onChange",
    );
    expect(cleared).toMatchObject([{ value: null, source: "clear" }]);
  });

  test("a group's header is no option, and the keys pass over it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness grouped />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    const groups = listbox(page).getByRole("group");
    await expect(groups).toHaveCount(3);
    await expect(
      listbox(page).getByRole("group", { name: "Asia" }).getByRole("option"),
    ).toHaveText(["Japan"]);
    await expect(page.getByRole("option", { name: "Asia" })).toHaveCount(0);
    await expectActive(root, page, "Brazil");
    await page.keyboard.press("End");
    await page.keyboard.press("Home");
    await expectActive(root, page, "Brazil");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Japan");
  });

  test("renderOption draws each option, told whether it is active", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness template />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(page.getByTestId("template")).toHaveCount(8);
    await expect(option(page, "Austria AT (active)")).toBeVisible();
    await expect(
      page.locator(".gridkit-forms-option").first().locator(".badge"),
    ).toHaveText("AT");
  });

  test("columns lay each option out as cells under a header row screen readers skip", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness columns />);
    await control(root).click();

    await expect(listbox(page)).toHaveClass(/is-columns/);
    const header = page.locator(".gridkit-forms-option-columns");
    await expect(header).toHaveAttribute("aria-hidden", "true");
    await expect(
      header.locator(".gridkit-forms-option-column-header"),
    ).toHaveText(["Country", "Capital", "Code"]);
    const japan = option(page, "Japan Tokyo +81");
    await expect(japan.locator(".gridkit-forms-option-cell")).toHaveText([
      "Japan",
      "Tokyo",
      "+81",
    ]);
    const cells = japan.locator(".gridkit-forms-option-cell");
    const country = await cells.nth(0).boundingBox();
    const code = await cells.nth(2).boundingBox();
    expect(code?.x ?? 0).toBeGreaterThan(country?.x ?? 0);
  });

  test("a long list draws only the options in view, and End reaches the last", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness many={5000} />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(listbox(page)).toHaveClass(/is-virtual/);
    expect(await page.getByRole("option").count()).toBeLessThan(100);
    await expect(option(page, "Option 1")).toHaveAttribute(
      "aria-setsize",
      "5000",
    );
    await page.keyboard.press("End");
    await expectActive(root, page, "Option 5000");
    await expect(option(page, "Option 5000")).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("n5000");
  });

  test("the handle opens and closes the list", async ({ mount, page }) => {
    const root = await mount(<SelectHarness />);
    await root.getByRole("button", { name: "Open" }).click();
    await expect(listbox(page)).toBeVisible();
    await expect(control(root)).toBeFocused();
    await root.getByRole("button", { name: "Close" }).click();
    await expectClosed(root, page);
  });

  test("a required select holds the form's submit until something is chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness required />);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("");
    await expect(control(root)).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["country","at"]]',
    );
  });

  test("a required select left empty says so", async ({ mount, page }) => {
    const root = await mount(<SelectHarness required />);
    await control(root).focus();
    await page.keyboard.press("Tab");
    await expect(root.locator(".gridkit-forms-message")).toHaveText([
      "Error: Choose an option",
    ]);
  });

  test('with showMessages="submit" a required select left empty stays quiet', async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness required showMessages="submit" />);
    await control(root).focus();
    await page.keyboard.press("Tab");
    expect(await eventNames(root)).toContain("onBlur");
    await expect(root.locator(".gridkit-forms-message")).toHaveCount(0);
  });

  test("display mode shows the label as text, with nothing to press", async ({
    mount,
  }) => {
    const root = await mount(
      <SelectHarness mode="display" defaultValue="fr" />,
    );
    const select = root.locator(".gridkit-forms-select");
    await expect(select).toHaveClass(/is-display/);
    await expect(select).toHaveText("France");
    await expect(
      select.locator("button, input:not([type=hidden])"),
    ).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveValue("fr");
  });

  test("read-only stays focusable and never opens", async ({ mount, page }) => {
    const root = await mount(<SelectHarness readOnly defaultValue="fr" />);
    await expect(control(root)).toHaveAttribute("aria-readonly", "true");
    await control(root).click();
    await page.keyboard.press("ArrowDown");
    await expect(control(root)).toBeFocused();
    await expectClosed(root, page);
  });

  test("disabled is out of the tab order and submits nothing", async ({
    mount,
  }) => {
    const root = await mount(<SelectHarness disabled defaultValue="fr" />);
    await expect(control(root)).toBeDisabled();
    await expect(hiddenValue(root)).toBeDisabled();
  });

  test("an error message marks the box", async ({ mount }) => {
    const root = await mount(
      <SelectHarness message={{ severity: "error", text: "Not shipped" }} />,
    );
    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
    await expect(
      root.locator(".gridkit-forms-select .gridkit-forms-control"),
    ).toHaveClass(/is-error/);
  });

  test("loading marks the control busy and shows the spinner", async ({
    mount,
  }) => {
    const root = await mount(<SelectHarness loading />);
    await expect(control(root)).toHaveAttribute("aria-busy", "true");
    await expect(root.locator(".gridkit-forms-spinner")).toHaveCount(1);
  });

  test("a form's reset puts back the default value", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness defaultValue="fr" />);
    await control(root).click();
    await option(page, "Germany").click();
    await expect(hiddenValue(root)).toHaveValue("de");

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(hiddenValue(root)).toHaveValue("fr");
    await expect(control(root)).toHaveText("France");
  });
});

test.describe("Select, searchable", () => {
  test("typing opens and filters the list, highlights the match, and announces the count", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("an");

    await expect(control(root)).toHaveJSProperty("tagName", "INPUT");
    await expect(control(root)).toHaveAttribute("aria-autocomplete", "list");
    await expect(page.getByRole("option")).toHaveText([
      "Canada",
      "France",
      "Germany",
      "Japan",
      "Netherlands",
    ]);
    await expectActive(root, page, "Canada");
    await expect(
      option(page, "Japan").locator("mark.gridkit-forms-match"),
    ).toHaveText("an");
    await expect(announcement(root)).toHaveText("5 results");
    await expect(control(root)).toHaveValue("an");
    await expect(hiddenValue(root)).toHaveValue("");

    const queries = (await loggedEvents(root)).filter(
      (event) => event.name === "onQueryChange",
    );
    expect(queries.map((event) => [event.value, event.source])).toEqual([
      ["a", "typing"],
      ["an", "typing"],
    ]);

    await page.keyboard.type("zz");
    await expect(page.getByRole("option")).toHaveCount(0);
    await expect(page.locator(".gridkit-forms-choice-status")).toHaveText(
      "No matches for “anzz”",
    );
  });

  test("Enter chooses the active match, and the box shows its label after leaving", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("ger");
    await page.keyboard.press("Enter");

    await expectClosed(root, page);
    await expect(control(root)).toHaveValue("Germany");
    await expect(hiddenValue(root)).toHaveValue("de");
    await page.keyboard.press("Tab");
    await expect(control(root)).toHaveValue("Germany");
  });

  test("the event order of typing, choosing and leaving", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable defaultValue="fr" />);
    await control(root).focus();
    await control(root).press("End");
    await page.keyboard.press("ControlOrMeta+a");
    await clearEvents(root);
    await page.keyboard.type("j");
    await expect(announcement(root)).toHaveText("1 result");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");

    expect(await eventNames(root)).toEqual([
      "onInput typing",
      "onQueryChange typing",
      "onOpenChange typing open",
      "onHighlightChange typing",
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
      "onOpenChange picker close",
      "onQueryChange picker",
      "onBeforeCommit typing tab",
      "onCommit typing tab",
      "onBlur",
    ]);
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ value: "jp", text: "Japan" });
  });

  test("Escape drops the search, and the chosen label comes back", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable defaultValue="fr" />);
    await control(root).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("ja");
    await expectActive(root, page, "Japan");
    const before = await eventCount(root);
    await page.keyboard.press("Escape");

    await expectClosed(root, page);
    await expect(control(root)).toHaveValue("France");
    await expect(hiddenValue(root)).toHaveValue("fr");
    const queries = (await loggedEvents(root))
      .slice(before)
      .filter((event) => event.name === "onQueryChange");
    expect(queries).toMatchObject([{ value: "", source: "revert" }]);
  });

  test("↓ and ↑ open on the chosen option, else the first or the last; Alt+↓ and F4 open on nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Austria");
    await page.keyboard.press("Escape");
    await page.keyboard.press("ArrowUp");
    await expectActive(root, page, "Netherlands");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(listbox(page)).toBeVisible();
    await expectNoneActive(root);
    await page.keyboard.press("Escape");
    await page.keyboard.press("F4");
    await expect(listbox(page)).toBeVisible();
    await expectNoneActive(root);
  });

  test("↑ opens a search box on the chosen option", async ({ mount, page }) => {
    const root = await mount(<SelectHarness searchable defaultValue="jp" />);
    await control(root).focus();
    await page.keyboard.press("ArrowUp");
    await expectActive(root, page, "Japan");
  });

  test("Home and End move the caret and clear the active option", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("an");
    await expectActive(root, page, "Canada");
    await page.keyboard.press("Home");
    await expectNoneActive(root);
    await page.keyboard.press("ArrowDown");
    await expectActive(root, page, "Canada");
    await page.keyboard.press("End");
    await expectNoneActive(root);
  });

  test("Alt+↑ chooses the active option and closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("me");
    await page.keyboard.press("Alt+ArrowUp");
    await expectClosed(root, page);
    await expect(hiddenValue(root)).toHaveValue("mx");
  });

  test("Tab chooses the highlighted match once something was typed, committing once", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("bra");
    await expectActive(root, page, "Brazil");
    const before = await eventCount(root);
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    await expect(control(root)).toHaveValue("Brazil");
    const commits = (await loggedEvents(root))
      .slice(before)
      .filter((event) => event.name === "onCommit");
    expect(commits).toMatchObject([{ value: "br", trigger: "tab" }]);
  });

  test("Tab with nothing typed leaves the value as it was", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable defaultValue="fr" />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("fr");
    await expect(control(root)).toHaveValue("France");
  });

  test("the chevron button opens and closes the list, keeping focus in the box", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    const chevron = root.getByRole("button", { name: "Show options" });
    await expect(chevron).toHaveAttribute("tabindex", "-1");
    await chevron.click();

    await expect(listbox(page)).toBeVisible();
    await expect(chevron).toHaveAttribute("aria-expanded", "true");
    await expect(control(root)).toBeFocused();
    await chevron.click();
    await expectClosed(root, page);
  });

  test("a press in the text opens the list and keeps it open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable />);
    await control(root).click();
    await expect(listbox(page)).toBeVisible();
    await control(root).click();
    await expect(listbox(page)).toBeVisible();
  });
});

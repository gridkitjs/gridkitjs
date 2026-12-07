// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupActionsHarness from "./support/forms/LookupActionsHarness";
import LookupRecentHarness from "./support/forms/LookupRecentHarness";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Customer" });
}

function recentGroup(page: Page): Locator {
  return listbox(page).getByRole("group", { name: "Recent" });
}

function hiddenValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="customer"]');
}

function createRow(page: Page, text: string): Locator {
  return listbox(page).getByRole("option", {
    name: `Create “${text}”`,
    exact: true,
  });
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose Customer" });
}

/** Opens the picker with F4 and types `code` into its Code search field. */
async function searchPicker(
  root: MountResult,
  page: Page,
  code: string,
): Promise<void> {
  await control(root).focus();
  await page.keyboard.press("F4");
  await typeInto(dialog(page).getByRole("textbox", { name: "Code" }), code);
}

/** The names of the events logged, each with its source when it has one. */
async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) =>
    [event.name, event.source].filter(Boolean).join(" "),
  );
}

/** The codes of the options in `scope`, in order. */
function codes(scope: Locator): Locator {
  return scope.locator(
    '[role="option"] .gridkit-forms-option-cell:nth-child(1 of .gridkit-forms-option-cell)',
  );
}

async function remount(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Remount" }).click();
}

/** Types `code` into the empty lookup and commits it with Enter, then empties the box. */
async function choose(
  root: MountResult,
  page: Page,
  code: string,
): Promise<void> {
  await typeInto(control(root), code);
  await page.keyboard.press("Enter");
  await expect(control(root)).toHaveValue(code);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
}

/** What the page keeps in `localStorage` under `key`, parsed. */
async function stored(page: Page, key: string): Promise<unknown> {
  return page.evaluate((storageKey) => {
    const text = window.localStorage.getItem(storageKey);
    return text === null ? null : (JSON.parse(text) as unknown);
  }, key);
}

test.describe("Lookup, recent values", () => {
  test("with recentKey, the records chosen are listed first once the lookup mounts again", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupRecentHarness recentKey="customer" />);
    await choose(root, page, "C-0003");
    await typeInto(control(root), "C-0012");
    await listbox(page)
      .getByRole("option")
      .filter({ hasText: "C-0012" })
      .click();
    await expect(hiddenValue(root)).toHaveValue("12");

    await remount(root);
    await expect(hiddenValue(root)).toHaveValue("");
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(codes(recentGroup(page))).toHaveText(["C-0012", "C-0003"]);
    // Listed once: under the header, not again among the rest.
    await expect(
      listbox(page).getByRole("option").filter({ hasText: "C-0012" }),
    ).toHaveCount(1);

    const kept = (await stored(page, "gridkit-forms-lookup:customer")) as {
      readonly label: string;
    }[];
    expect(kept.map((entry) => entry.label)).toEqual(["C-0012", "C-0003"]);
    expect(kept.every((entry) => !("data" in entry))).toBe(true);

    await recentGroup(page)
      .getByRole("option")
      .filter({ hasText: "C-0003" })
      .click();
    await expect(hiddenValue(root)).toHaveValue("3");
    await expect(control(root)).toHaveValue("C-0003");
    const commit = (await loggedEvents(root)).findLast(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ value: 3, source: "picker" });
  });

  test("lists only while the code is empty, at most recentCount", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupRecentHarness recentKey="customer" recentCount={2} />,
    );
    await choose(root, page, "C-0003");
    await choose(root, page, "C-0005");
    await choose(root, page, "C-0007");

    await page.keyboard.press("ArrowDown");
    await expect(codes(recentGroup(page))).toHaveText(["C-0007", "C-0005"]);
    await page.keyboard.type("C-00");
    await expect(recentGroup(page)).toHaveCount(0);
  });

  test("with several values, the records chosen already are left out", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupRecentHarness recentKey="customer" multiple />,
    );
    await typeInto(control(root), "C-0003");
    await page.keyboard.press("Enter");
    await page.keyboard.type("C-0005");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveCount(2);

    await remount(root);
    await typeInto(control(root), "C-0005");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await expect(codes(recentGroup(page))).toHaveText(["C-0003"]);
  });

  test("without recentKey, nothing is kept or listed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupRecentHarness />);
    await choose(root, page, "C-0003");
    await remount(root);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(listbox(page)).toBeVisible();
    await expect(recentGroup(page)).toHaveCount(0);
    expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
  });

  test("a storage that throws on getItem and setItem leaves the lookup working, with no recent values", async ({
    mount,
    page,
  }) => {
    await page.evaluate(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
      Storage.prototype.setItem = () => {
        throw new DOMException("Full", "QuotaExceededError");
      };
    });
    const root = await mount(<LookupRecentHarness recentKey="customer" />);
    await choose(root, page, "C-0003");
    await remount(root);

    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(listbox(page)).toBeVisible();
    await expect(recentGroup(page)).toHaveCount(0);
    await page.keyboard.type("C-0005");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("5");
  });
});

test.describe("Lookup, create new", () => {
  test("a Create row follows a code no record has, and makes the record it chooses", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="now" />);
    await typeInto(control(root), "z-1");
    await expect(createRow(page, "z-1")).toHaveClass(/is-create/);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(listbox(page)).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveValue("901");
    await expect(control(root)).toHaveValue("Z-1");
    await expect(root.getByText("New customer 1")).toBeVisible();
    const events = await loggedEvents(root);
    expect(
      events
        .filter((event) => event.name === "onCreate")
        .map((event) => [event.value, event.native]),
    ).toEqual([["z-1", "keydown"]]);
    expect(events.findLast((event) => event.name === "onCommit")).toMatchObject(
      { value: 901, source: "picker" },
    );
  });

  test("a code a loaded record has gets no Create row", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="now" />);
    await typeInto(control(root), "c-0003");
    await expect(
      listbox(page).getByRole("option").filter({ hasText: "C-0003" }),
    ).toBeVisible();
    await expect(
      listbox(page).getByRole("option", { name: /^Create/ }),
    ).toHaveCount(0);
  });

  test("an awaited create shows the row busy, then chooses its record", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="later" />);
    await typeInto(control(root), "Z-1");
    await createRow(page, "Z-1").click();

    await expect(createRow(page, "Z-1")).toHaveAttribute("aria-busy", "true");
    await expect(hiddenValue(root)).toHaveValue("901");
    await expect(listbox(page)).toHaveCount(0);
    await expect(control(root)).toHaveValue("Z-1");
  });

  test("null creates nothing, and a failed create says so in the list", async ({
    mount,
    page,
  }) => {
    const refused = await mount(<LookupActionsHarness create="refuse" />);
    await typeInto(control(refused), "Z-1");
    await createRow(page, "Z-1").click();
    await expect(createRow(page, "Z-1")).not.toHaveAttribute("aria-busy");
    await expect(hiddenValue(refused)).toHaveValue("");
    expect(await eventNames(refused)).toEqual(["onCreate"]);
    await refused.unmount();

    const failed = await mount(<LookupActionsHarness create="fail" />);
    await typeInto(control(failed), "Z-1");
    await createRow(page, "Z-1").click();
    await expect(page.locator(".gridkit-forms-choice-status")).toHaveText(
      "Couldn't create “Z-1”",
    );
    await expect(createRow(page, "Z-1")).not.toHaveAttribute("aria-busy");
    await expect(hiddenValue(failed)).toHaveValue("");
  });

  test("with several values, the record made joins the chips", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupActionsHarness create="now" multiple value={3} />,
    );
    await typeInto(control(root), "Z-1");
    await createRow(page, "Z-1").click();

    await expect(hiddenValue(root)).toHaveCount(2);
    await expect(hiddenValue(root).nth(1)).toHaveValue("901");
    await expect(control(root)).toHaveValue("");
  });

  test("the picker's New button makes a record from the first search field, chooses it and closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="now" picker />);
    await searchPicker(root, page, "z-9");
    await dialog(page).getByRole("button", { name: "New" }).click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("901");
    await expect(control(root)).toHaveValue("Z-9");
    expect(await eventNames(root)).toEqual([
      "onPickerOpenChange keyboard",
      "onCreate",
      "onChange picker",
      "onCommit picker",
      "onPickerOpenChange picker",
    ]);
  });

  test("an awaited New is busy until its record arrives", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="later" picker />);
    await searchPicker(root, page, "Z-9");
    const create = dialog(page).getByRole("button", { name: "New" });
    await create.click();

    await expect(create).toHaveAttribute("aria-busy", "true");
    await expect(create).toHaveAttribute("aria-disabled", "true");
    await expect(create).toBeFocused();
    await expect(dialog(page)).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveValue("901");
  });

  test("a failed New says so in the dialog, which stays open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupActionsHarness create="fail" picker />);
    await searchPicker(root, page, "Z-9");
    await dialog(page).getByRole("button", { name: "New" }).click();

    await expect(dialog(page).getByRole("alert")).toHaveText(
      "Couldn't create “Z-9”",
    );
    await expect(
      dialog(page).getByRole("button", { name: "New" }),
    ).not.toHaveAttribute("aria-busy");
    await expect(hiddenValue(root)).toHaveValue("");

    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await page.keyboard.press("F4");
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  });

  test("with several values, New adds the record to those ticked", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupActionsHarness create="now" picker multiple value={3} />,
    );
    await searchPicker(root, page, "Z-9");
    await dialog(page).getByRole("button", { name: "New" }).click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveCount(2);
    await expect(hiddenValue(root).nth(0)).toHaveValue("3");
    await expect(hiddenValue(root).nth(1)).toHaveValue("901");
  });
});

test.describe("Lookup, open record", () => {
  test("with onOpenRecord, a button after the code hands the handler the record", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupActionsHarness openRecord="callback" value={3} />,
    );
    const open = root.getByRole("button", { name: "Open C-0003" });
    await control(root).focus();
    await page.keyboard.press("Tab");
    await expect(open).toBeFocused();

    await page.keyboard.press("Enter");
    await open.click();
    const opened = (await loggedEvents(root)).filter(
      (event) => event.name === "onOpenRecord",
    );
    expect(opened.map((event) => [event.value, event.text])).toEqual([
      [3, "C-0003"],
      [3, "C-0003"],
    ]);
    await expect(open).toBeFocused();
  });

  test("with recordHref, a link goes to the record's page", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupActionsHarness openRecord="href" value={3} />,
    );
    await expect(
      root.getByRole("link", { name: "Open C-0003" }),
    ).toHaveAttribute("href", "#customer-C-0003");
  });

  test("with both, onOpenRecord runs on the link's click and may keep it from being followed", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupActionsHarness openRecord="both" value={3} />,
    );
    await root.getByRole("link", { name: "Open C-0003" }).click();

    expect(await eventNames(root)).toEqual(["onOpenRecord"]);
    expect(await page.evaluate(() => window.location.hash)).toBe("");
  });

  test("shows only for a record held and not typed over, and not while disabled", async ({
    mount,
    page,
  }) => {
    const empty = await mount(<LookupActionsHarness openRecord="callback" />);
    await expect(empty.getByRole("button", { name: /^Open/ })).toHaveCount(0);
    await empty.unmount();

    const root = await mount(
      <LookupActionsHarness openRecord="callback" value={3} />,
    );
    await control(root).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("C-0005");
    await expect(root.getByRole("button", { name: /^Open/ })).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(
      root.getByRole("button", { name: "Open C-0005" }),
    ).toBeVisible();
    await root.unmount();

    const readOnly = await mount(
      <LookupActionsHarness openRecord="callback" value={3} readOnly />,
    );
    await expect(
      readOnly.getByRole("button", { name: "Open C-0003" }),
    ).toBeVisible();
    await readOnly.unmount();

    const disabled = await mount(
      <LookupActionsHarness openRecord="callback" value={3} disabled />,
    );
    await expect(disabled.getByRole("button", { name: /^Open/ })).toHaveCount(
      0,
    );
  });
});

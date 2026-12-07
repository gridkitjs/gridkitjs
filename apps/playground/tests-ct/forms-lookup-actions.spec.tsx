// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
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

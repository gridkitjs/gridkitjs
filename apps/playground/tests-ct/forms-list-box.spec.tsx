// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator } from "@playwright/test";
import { expect, test } from "./support/coverage";
import GroupHarness from "./support/forms/GroupHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

/** Empties the event log, for the action under test. */
async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

function list(root: MountResult): Locator {
  return root.getByRole("listbox", { name: "Fruit" });
}

function option(root: MountResult, name: string): Locator {
  return list(root).getByRole("option", { name, exact: true });
}

const PICK = [
  "onBeforeChange picker",
  "onChange picker",
  "onValidate picker",
  "onBeforeCommit picker picker",
  "onCommit picker picker",
];

test.describe("ListBox", () => {
  test("is a listbox named by the field, its chosen option selected", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" defaultValue="banana" />,
    );

    await expect(list(root).getByRole("option")).toHaveCount(5);
    await expect(option(root, "Banana")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(option(root, "Apple")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(option(root, "Cherry")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("a press chooses and commits at once, with the picker as source", async ({
    mount,
  }) => {
    const root = await mount(<GroupHarness component="list-box" />);
    await option(root, "Apple").focus();
    await clearEvents(root);

    await option(root, "Date").click();

    await expect(option(root, "Date")).toHaveAttribute("aria-selected", "true");
    await expect(root.getByTestId("value")).toHaveText('"date"');
    await expect(eventItems(root)).toHaveText(PICK);
    expect((await loggedEvents(root)).at(-1)?.native).toBe("click");
  });

  test("with one value the arrows choose as they move, skipping disabled options", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" defaultValue="banana" />,
    );
    await option(root, "Banana").focus();

    await page.keyboard.press("ArrowDown");

    await expect(option(root, "Date")).toBeFocused();
    await expect(root.getByTestId("value")).toHaveText('"date"');

    await page.keyboard.press("e");
    await expect(option(root, "Elderberry")).toBeFocused();
    await expect(root.getByTestId("value")).toHaveText('"elderberry"');
  });

  test("without selectionFollowsFocus the arrows move and Space chooses", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness
        component="list-box"
        selectionFollowsFocus={false}
        defaultValue="apple"
      />,
    );
    await option(root, "Apple").focus();

    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Banana")).toBeFocused();
    await expect(root.getByTestId("value")).toHaveText('"none"');

    await page.keyboard.press("Space");
    await expect(root.getByTestId("value")).toHaveText('"banana"');
  });

  test("Tab enters at the chosen option and leaves in one step", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" defaultValue="date" />,
    );
    await root.getByRole("textbox", { name: "Before" }).focus();

    await page.keyboard.press("Tab");
    await expect(option(root, "Date")).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(root.getByRole("textbox", { name: "Next" })).toBeFocused();
  });

  test("leaving the list commits nothing more", async ({ mount, page }) => {
    const root = await mount(<GroupHarness component="list-box" />);
    await option(root, "Apple").click();
    await clearEvents(root);

    await page.keyboard.press("Tab");

    await expect(eventItems(root)).toHaveText(["onBlur"]);
  });

  test("with multiple, Space ticks, Shift ticks a range and Ctrl+A ticks all", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" multiple options="many" many={8} />,
    );
    await expect(list(root)).toHaveAttribute("aria-multiselectable", "true");
    await option(root, "Option 2").focus();

    await page.keyboard.press("Space");
    await expect(option(root, "Option 2")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(root.getByTestId("value")).toHaveText('["o2"]');

    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(root.getByTestId("value")).toHaveText('["o2","o3","o4"]');

    await page.keyboard.press("ArrowDown");
    await expect(root.getByTestId("value")).toHaveText('["o2","o3","o4"]');

    await page.keyboard.press("ControlOrMeta+a");
    await expect(list(root).locator('[aria-checked="true"]')).toHaveCount(8);
  });

  test("with multiple and maxCount, nothing past the limit ticks", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="list-box"
        multiple
        maxCount={2}
        defaultValue={["apple", "banana"]}
      />,
    );

    await expect(option(root, "Date")).toHaveAttribute("aria-disabled", "true");
    await option(root, "Date").click({ force: true });

    await expect(root.getByTestId("value")).toHaveText('"none"');
    await expect(option(root, "Date")).toHaveAttribute("aria-checked", "false");
    await expect(root.getByText("Up to 2", { exact: false })).toBeVisible();

    await option(root, "Banana").click();
    await expect(root.getByTestId("value")).toHaveText('["apple"]');
    await expect(option(root, "Date")).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("searchable, typing narrows the list and ↓ moves into it", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" searchable multiple />,
    );
    const search = root.getByRole("searchbox", { name: "Fruit" });

    await typeInto(search, "an");
    await expect(list(root).getByRole("option")).toHaveText(["Banana"]);

    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Banana")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(root.getByTestId("value")).toHaveText('["banana"]');
  });

  test("10 000 options draw only the rows in view and stay quick to search", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness
        component="list-box"
        options="many"
        many={10_000}
        searchable
        multiple
      />,
    );
    await expect(list(root)).toHaveClass(/is-virtual/);
    expect(await list(root).getByRole("option").count()).toBeLessThan(100);

    const search = root.getByRole("searchbox", { name: "Fruit" });
    const started = Date.now();
    await typeInto(search, "9999");
    await expect(list(root).getByRole("option")).toHaveText(["Option 9999"]);
    expect(Date.now() - started).toBeLessThan(3000);

    await search.fill("");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await expect(option(root, "Option 10000")).toBeFocused();
  });

  test("required with nothing chosen, the form refuses to submit", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" required name="fruit" />,
    );

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("none");

    await option(root, "Banana").click();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["fruit","banana"]]',
    );
  });

  test("read-only, the keys move and nothing is chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" readOnly defaultValue="apple" />,
    );
    await expect(list(root)).toHaveAttribute("aria-readonly", "true");
    await option(root, "Apple").focus();

    await page.keyboard.press("ArrowDown");
    await option(root, "Date").click();

    await expect(option(root, "Apple")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(root.getByTestId("value")).toHaveText('"none"');
  });

  test("display mode draws the label as text, with nothing to operate", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="list-box" mode="display" defaultValue="date" />,
    );

    const box = root.locator(".gridkit-forms-list-box");
    await expect(box).toContainText("Date");
    await expect(root.getByRole("listbox")).toHaveCount(0);
    await expect(box.locator("input:not([type=hidden]), button")).toHaveCount(
      0,
    );
  });

  test("a form's reset puts back the default value", async ({ mount }) => {
    const root = await mount(
      <GroupHarness
        component="list-box"
        multiple
        name="fruit"
        defaultValue={["apple"]}
      />,
    );
    await root.getByRole("option", { name: "Banana" }).click();
    await expect(root.getByRole("option", { name: "Banana" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(root.getByRole("option", { name: "Banana" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await expect(root.getByRole("option", { name: "Apple" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

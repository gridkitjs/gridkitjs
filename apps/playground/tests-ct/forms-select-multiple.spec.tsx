// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import MultiSelectHarness from "./support/forms/MultiSelectHarness";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Countries" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Countries" });
}

function option(page: Page, name: string): Locator {
  return page.getByRole("option", { name, exact: true });
}

function chips(root: MountResult): Locator {
  return root.getByRole("list", { name: "Chosen" });
}

function chip(root: MountResult, name: string): Locator {
  return chips(root).getByRole("listitem").filter({ hasText: name });
}

function removeButton(root: MountResult, name: string): Locator {
  return root.getByRole("button", { name: `Remove ${name}` });
}

async function submittedValues(root: MountResult): Promise<string[]> {
  return root
    .locator('input[type="hidden"][name="countries"]')
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

async function eventNames(root: MountResult): Promise<string[]> {
  return (await eventItems(root).allTextContents()).map((text) => text.trim());
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
}

test.describe("Select, multiple", () => {
  test("Enter and Space tick options and keep the list open; closing commits once", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(listbox(page)).toHaveAttribute("aria-multiselectable", "true");
    await expect(option(page, "Austria")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await clearEvents(root);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press(" ");

    await expect(option(page, "Austria")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(option(page, "Brazil")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(announcement(root)).toHaveText("2 selected");
    expect(await submittedValues(root)).toEqual(["at", "br"]);
    expect(await eventNames(root)).not.toContain("onCommit");

    await page.keyboard.press("Escape");
    await expect(listbox(page)).toHaveCount(0);
    await expect(chip(root, "Austria")).toBeVisible();
    await expect(chip(root, "Brazil")).toBeVisible();
    const commits = (await loggedEvents(root)).filter(
      (event) => event.name === "onCommit",
    );
    expect(commits).toHaveLength(1);
    expect(commits[0]?.value).toEqual(["at", "br"]);
    await expect(control(root)).toBeFocused();
  });

  test("a press toggles an option, and a chip's remove button removes it at once", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness defaultValue={["fr"]} />);
    await control(root).click();
    await option(page, "Japan").click();
    await option(page, "France").click();

    await expect(option(page, "France")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    expect(await submittedValues(root)).toEqual(["jp"]);

    await clearEvents(root);
    await removeButton(root, "Japan").click();
    await expect(chips(root)).toHaveCount(0);
    expect(await submittedValues(root)).toEqual([]);
    await expect(announcement(root)).toHaveText("Japan removed");
    const changes = (await loggedEvents(root)).filter(
      (event) => event.name === "onChange" || event.name === "onCommit",
    );
    expect(changes.map((event) => [event.name, event.source])).toEqual([
      ["onChange", "remove"],
      ["onCommit", "remove"],
    ]);
  });

  test("the keys move from the search box to the chips and remove them", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness searchable defaultValue={["at", "br", "ca"]} />,
    );
    await control(root).focus();

    await page.keyboard.press("ArrowLeft");
    await expect(removeButton(root, "Canada")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(removeButton(root, "Brazil")).toBeFocused();
    await page.keyboard.press("Delete");
    await expect(chip(root, "Brazil")).toHaveCount(0);
    await expect(removeButton(root, "Canada")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(control(root)).toBeFocused();

    await page.keyboard.press("Backspace");
    await expect(chip(root, "Canada")).toHaveCount(0);
    expect(await submittedValues(root)).toEqual(["at"]);
    await expect(control(root)).toBeFocused();
  });

  test("typing filters the list, a choice keeps the search, and closing drops it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness searchable />);
    await control(root).focus();
    await page.keyboard.type("an");

    await expect(page.getByRole("option")).toHaveText([
      "Canada",
      "France",
      "Germany",
      "Japan",
      "Netherlands",
    ]);
    await page.keyboard.press("Enter");
    await expect(option(page, "Canada")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(control(root)).toHaveValue("an");
    await page.keyboard.press("Escape");
    await expect(control(root)).toHaveValue("");
    await expect(chip(root, "Canada")).toBeVisible();
  });

  test("unfocused chips keep to one line with a count of the rest, and all show while focused", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness
        width={260}
        defaultValue={["at", "br", "ca", "fr", "de", "jp"]}
      />,
    );
    const more = root.locator(".gridkit-forms-chips-more");

    await expect(more).toBeVisible();
    const hidden = Number(
      (await more.locator("[aria-hidden]").textContent())?.slice(1),
    );
    expect(hidden).toBeGreaterThan(0);
    await expect(more).toContainText(`and ${String(hidden)} more`);
    const shown = root.locator(".gridkit-forms-chip:not(.is-overflow)");
    await expect(shown).toHaveCount(6 - hidden);
    const box = await chips(root).boundingBox();
    const lastShown = await shown.last().boundingBox();
    expect(lastShown).not.toBeNull();
    expect(box).not.toBeNull();
    if (box !== null && lastShown !== null) {
      expect(lastShown.x + lastShown.width).toBeLessThanOrEqual(
        box.x + box.width + 1,
      );
    }

    await root.getByRole("button", { name: "Wider" }).click();
    await expect
      .poll(async () =>
        root.locator(".gridkit-forms-chip:not(.is-overflow)").count(),
      )
      .toBeGreaterThan(6 - hidden);

    await control(root).focus();
    await expect(more).toHaveCount(0);
    await expect(root.locator(".gridkit-forms-chip.is-overflow")).toHaveCount(
      0,
    );
    await page.keyboard.press("Tab");
    await expect(chips(root)).toHaveClass(/is-collapsed/);
  });

  test("maxChips caps the chips shown while unfocused", async ({ mount }) => {
    const root = await mount(
      <MultiSelectHarness
        width={600}
        maxChips={2}
        defaultValue={["at", "br", "ca", "fr"]}
      />,
    );
    await expect(
      root.locator(".gridkit-forms-chip:not(.is-overflow)"),
    ).toHaveCount(2);
    await expect(root.locator(".gridkit-forms-chips-more")).toContainText("+2");
  });

  test("maxCount disables the other options once reached, and a longer value is an error", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness maxCount={2} defaultValue={["at"]} />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await option(page, "Brazil").click();

    await expect(option(page, "Canada")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(option(page, "Austria")).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(
      page.locator(".gridkit-forms-choice-status.is-hint"),
    ).toHaveText("Up to 2 choices");
    await expect(announcement(root)).toHaveText("Up to 2 choices");
    await option(page, "Canada").click({ force: true });
    expect(await submittedValues(root)).toEqual(["at", "br"]);
    await page.keyboard.press("Escape");

    await root.getByRole("button", { name: "Too many" }).click();
    await control(root).focus();
    await page.keyboard.press("Tab");
    await expect(root.getByText("Choose no more than 2")).toBeVisible();
  });

  test("minCount refuses a value holding fewer, once it holds one", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness minCount={2} />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");

    await expect(root.getByText("Choose at least 2")).toBeVisible();
  });

  test("Select all ticks every option, shows mixed while some are chosen, and clears them again", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness selectAll defaultValue={["fr"]} />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    const all = option(page, "Select all");

    await expect(all).toHaveAttribute("aria-checked", "mixed");
    await all.click();
    await expect(all).toHaveAttribute("aria-checked", "true");
    expect(await submittedValues(root)).toHaveLength(8);
    await all.click();
    await expect(all).toHaveAttribute("aria-checked", "false");
    expect(await submittedValues(root)).toEqual([]);
  });

  test("Ctrl+A chooses every option, and Shift+↓ extends the choice", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");

    expect(await submittedValues(root)).toEqual(["at", "br", "ca"]);
    await page.keyboard.press("Control+a");
    expect(await submittedValues(root)).toHaveLength(8);
  });

  test("clearing keeps a chosen disabled option, which has no remove button", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness
        clearable
        disabledGermany
        defaultValue={["de", "fr"]}
      />,
    );
    await expect(removeButton(root, "Germany")).toHaveCount(0);
    await expect(chip(root, "Germany")).toHaveClass(/is-disabled/);
    await root.getByRole("button", { name: "Clear", exact: true }).click();

    expect(await submittedValues(root)).toEqual(["de"]);
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });

  test("a select-only control reads the chosen labels, and a press on the chips opens the list", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness defaultValue={["at", "jp"]} />,
    );

    await expect(control(root)).toHaveText("Austria and Japan");
    await chip(root, "Japan").locator(".gridkit-forms-chip-label").click();
    await expect(listbox(page)).toBeVisible();
    await expect(control(root)).toBeFocused();
  });

  test("read-only shows chips without remove buttons", async ({ mount }) => {
    const root = await mount(
      <MultiSelectHarness readOnly defaultValue={["at", "jp"]} />,
    );
    await expect(chip(root, "Austria")).toBeVisible();
    await expect(root.locator(".gridkit-forms-chip-remove")).toHaveCount(0);
  });

  test("display mode lists the labels as text", async ({ mount }) => {
    const root = await mount(
      <MultiSelectHarness mode="display" defaultValue={["at", "jp"]} />,
    );
    await expect(root.locator(".gridkit-forms-select")).toContainText(
      "Austria and Japan",
    );
    expect(await submittedValues(root)).toEqual(["at", "jp"]);
  });

  test("a form's reset puts back the default value", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiSelectHarness defaultValue={["at"]} />);
    await control(root).click();
    await option(page, "Brazil").click();
    await page.keyboard.press("Escape");
    expect(await submittedValues(root)).toEqual(["at", "br"]);

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(chip(root, "Brazil")).toHaveCount(0);
    expect(await submittedValues(root)).toEqual(["at"]);
  });
});

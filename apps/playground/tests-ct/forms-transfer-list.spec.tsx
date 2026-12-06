// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import TransferListHarness from "./support/forms/TransferListHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

/** Empties the event log, for the action under test. */
async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

function available(root: MountResult): Locator {
  return root.getByRole("listbox", { name: "Available" });
}

function chosen(root: MountResult): Locator {
  return root.getByRole("listbox", { name: "Chosen" });
}

function option(list: Locator, name: string): Locator {
  return list.getByRole("option", { name, exact: true });
}

function button(root: MountResult, name: string): Locator {
  return root.getByRole("button", { name, exact: true });
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

function keysOf(options: readonly unknown[] | undefined): unknown[] {
  return (options ?? []).map((entry) => (entry as { value: unknown }).value);
}

/** The last change's value and the details a transfer list adds, options as their keys. */
async function lastChange(root: MountResult) {
  const change = (await loggedEvents(root)).findLast(
    (event) => event.name === "onChange",
  );
  return {
    value: change?.value,
    added: keysOf(change?.added),
    removed: keysOf(change?.removed),
    moved: change?.moved,
    native: change?.native,
  };
}

/** Drags a chosen row with the mouse to the top or bottom quarter of another. */
async function dragRow(
  page: Page,
  from: Locator,
  to: Locator,
  edge: "top" | "bottom",
): Promise<void> {
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (start === null || end === null) {
    throw new Error("A row to drag is not drawn.");
  }
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    start.x + start.width / 2,
    start.y + start.height / 2 + 6,
    { steps: 2 },
  );
  const y = edge === "top" ? end.y + end.height / 4 : end.y + end.height * 0.75;
  await page.mouse.move(end.x + end.width / 2, y, { steps: 4 });
}

const PICK = [
  "onBeforeChange picker",
  "onChange picker",
  "onValidate picker",
  "onBeforeCommit picker picker",
  "onCommit picker picker",
];

test.describe("TransferList", () => {
  test("is a group named by the field, holding two listboxes named by their titles", async ({
    mount,
  }) => {
    const root = await mount(
      <TransferListHarness defaultValue={["banana", "date"]} />,
    );

    await expect(root.getByRole("group", { name: "Fruit" })).toBeVisible();
    await expect(available(root).getByRole("option")).toHaveText([
      "Apple",
      "Cherry",
      "Elderberry",
    ]);
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Banana",
      "Date",
    ]);
    await expect(available(root)).toHaveAttribute(
      "aria-multiselectable",
      "true",
    );
    await expect(option(available(root), "Cherry")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(
      root.locator(".gridkit-forms-transfer-list-count").first(),
    ).toHaveText("3");
  });

  test("Enter moves the focused option across, commits at once and announces it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TransferListHarness />);
    await option(available(root), "Apple").focus();
    await clearEvents(root);

    await page.keyboard.press("Enter");

    await expect(chosen(root).getByRole("option")).toHaveText(["Apple"]);
    await expect(eventItems(root)).toHaveText(PICK);
    expect(await lastChange(root)).toEqual({
      value: ["apple"],
      added: ["apple"],
      removed: [],
      moved: "toChosen",
      native: "keydown",
    });
    await expect(announcement(root)).toHaveText("1 item moved to Chosen");
    // Focus stays in the list, on the option after the one moved.
    await expect(option(available(root), "Banana")).toBeFocused();
  });

  test("the buttons move the ticked options, which stay ticked in the list they reach", async ({
    mount,
  }) => {
    const root = await mount(<TransferListHarness />);
    const toChosen = button(root, "Move selected to Chosen");
    const toAvailable = button(root, "Move selected to Available");
    await expect(toChosen).toBeDisabled();
    await expect(toAvailable).toBeDisabled();

    await option(available(root), "Apple").click();
    await option(available(root), "Date").click();
    await expect(option(available(root), "Date")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(
      root.locator(".gridkit-forms-transfer-list-count").first(),
    ).toHaveText("2/5");
    await clearEvents(root);
    await toChosen.click();

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Date",
    ]);
    expect(await lastChange(root)).toMatchObject({
      value: ["apple", "date"],
      moved: "toChosen",
      native: "click",
    });
    await expect(announcement(root)).toHaveText("2 items moved to Chosen");
    await expect(option(chosen(root), "Apple")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(toChosen).toBeDisabled();

    // The moved options are still ticked, so one press puts them back.
    await toAvailable.click();
    await expect(chosen(root).getByRole("option")).toHaveCount(0);
    await expect(root.getByTestId("value")).toHaveText("null");
    expect(await lastChange(root)).toMatchObject({
      removed: ["apple", "date"],
      moved: "toAvailable",
    });
    await expect(
      root.getByRole("group", { name: "Fruit" }).locator(":focus"),
    ).toHaveCount(1);
  });

  test("a double click moves an option across", async ({ mount }) => {
    const root = await mount(
      <TransferListHarness defaultValue={["apple", "banana"]} />,
    );
    await clearEvents(root);

    await option(chosen(root), "Apple").dblclick();

    await expect(chosen(root).getByRole("option")).toHaveText(["Banana"]);
    expect(await lastChange(root)).toEqual({
      value: ["banana"],
      added: [],
      removed: ["apple"],
      moved: "toAvailable",
      native: "dblclick",
    });
  });

  test("moving all takes only the options the search shows, never a disabled one", async ({
    mount,
  }) => {
    const root = await mount(<TransferListHarness searchable />);
    const search = root.getByRole("searchbox", { name: "Available" });

    await typeInto(search, "e");
    await expect(available(root).getByRole("option")).toHaveText([
      "Apple",
      "Cherry",
      "Date",
      "Elderberry",
    ]);
    await button(root, "Move all to Chosen").click();

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Date",
      "Elderberry",
    ]);
    await search.fill("");
    await expect(available(root).getByRole("option")).toHaveText([
      "Banana",
      "Cherry",
    ]);
    await button(root, "Move all to Available").click();
    await expect(chosen(root).getByRole("option")).toHaveCount(0);
  });

  test("Ctrl+A ticks every option shown and Shift ticks a range", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TransferListHarness />);
    await option(available(root), "Apple").focus();

    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(option(available(root), "Banana")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Banana",
    ]);

    await option(available(root), "Date").focus();
    await page.keyboard.press("ControlOrMeta+a");
    await expect(option(available(root), "Elderberry")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Banana",
      "Date",
      "Elderberry",
    ]);
  });

  test("ordering by the buttons and by Alt with an arrow moves the ticked block", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness
        orderable
        defaultValue={["apple", "banana", "date"]}
      />,
    );
    const up = button(root, "Move up");
    const down = button(root, "Move down");
    await expect(up).toBeDisabled();

    await option(chosen(root), "Date").click();
    await expect(down).toBeDisabled();
    await clearEvents(root);
    await up.click();

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Date",
      "Banana",
    ]);
    await expect(eventItems(root)).toHaveText(PICK);
    expect(await lastChange(root)).toEqual({
      value: ["apple", "date", "banana"],
      added: [],
      removed: [],
      moved: "reorder",
      native: "click",
    });

    await option(chosen(root), "Date").focus();
    await page.keyboard.press("Alt+ArrowUp");
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Date",
      "Apple",
      "Banana",
    ]);
    await expect(up).toBeDisabled();
    await expect(option(chosen(root), "Date")).toBeFocused();

    // An unticked list orders the focused option.
    await page.keyboard.press("Space");
    await option(chosen(root), "Apple").focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Date",
      "Banana",
      "Apple",
    ]);
  });

  test("Alt with an arrow orders nothing when the list is not orderable", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness defaultValue={["apple", "banana"]} />,
    );
    await expect(button(root, "Move up")).toHaveCount(0);
    await option(chosen(root), "Banana").focus();

    await page.keyboard.press("Alt+ArrowUp");

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Banana",
    ]);
  });

  test("a mouse drag drops a row where the line shows", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness
        orderable
        defaultValue={["apple", "banana", "date"]}
      />,
    );
    await clearEvents(root);

    await dragRow(
      page,
      option(chosen(root), "Date"),
      option(chosen(root), "Apple"),
      "top",
    );
    await expect(option(chosen(root), "Date")).toHaveClass(/is-dragging/);
    await expect(option(chosen(root), "Apple")).toHaveClass(/is-drop-before/);
    await page.mouse.up();

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Date",
      "Apple",
      "Banana",
    ]);
    expect(await lastChange(root)).toMatchObject({
      moved: "reorder",
      native: "pointerup",
    });
    await expect(
      chosen(root).locator(".is-dragging, .is-drop-before, .is-drop-after"),
    ).toHaveCount(0);
    // The click that ends a drag ticks nothing.
    await expect(option(chosen(root), "Date")).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  test("a drag of a ticked row moves every ticked row, and Escape cancels one", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness
        orderable
        defaultValue={["apple", "banana", "date", "elderberry"]}
      />,
    );
    await option(chosen(root), "Apple").click();
    await option(chosen(root), "Banana").click();

    await dragRow(
      page,
      option(chosen(root), "Apple"),
      option(chosen(root), "Elderberry"),
      "bottom",
    );
    await expect(option(chosen(root), "Elderberry")).toHaveClass(
      /is-drop-after/,
    );
    await page.mouse.up();
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Date",
      "Elderberry",
      "Apple",
      "Banana",
    ]);

    await clearEvents(root);
    await dragRow(
      page,
      option(chosen(root), "Date"),
      option(chosen(root), "Banana"),
      "bottom",
    );
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(chosen(root).getByRole("option")).toHaveText([
      "Date",
      "Elderberry",
      "Apple",
      "Banana",
    ]);
    await expect(eventItems(root)).toHaveCount(0);
  });

  test("maxCount stops moves into the chosen list once it is full", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness maxCount={2} defaultValue={["apple"]} />,
    );
    await option(available(root), "Banana").click();
    await option(available(root), "Date").click();

    await button(root, "Move selected to Chosen").click();

    await expect(chosen(root).getByRole("option")).toHaveText([
      "Apple",
      "Banana",
    ]);
    await expect(button(root, "Move selected to Chosen")).toBeDisabled();
    await expect(button(root, "Move all to Chosen")).toBeDisabled();
    await expect(
      root.locator(".gridkit-forms-choice-status.is-hint"),
    ).toHaveText("Up to 2 choices");
    await option(available(root), "Elderberry").focus();
    await page.keyboard.press("Enter");
    await expect(chosen(root).getByRole("option")).toHaveCount(2);
  });

  test("minCount is checked as an error", async ({ mount, page }) => {
    const root = await mount(
      <TransferListHarness minCount={2} defaultValue={["apple", "banana"]} />,
    );
    await option(chosen(root), "Apple").focus();

    await page.keyboard.press("Enter");

    expect(
      (await loggedEvents(root)).findLast((e) => e.name === "onValidate")
        ?.valid,
    ).toBe(false);
  });

  test("read-only, the lists browse and nothing ticks or moves", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TransferListHarness readOnly defaultValue={["apple"]} />,
    );
    await option(available(root), "Banana").focus();

    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");

    await expect(option(available(root), "Date")).toBeFocused();
    await expect(chosen(root).getByRole("option")).toHaveText(["Apple"]);
    await expect(chosen(root)).toHaveAttribute("aria-readonly", "true");
    await expect(button(root, "Move all to Chosen")).toBeDisabled();
    await expect(button(root, "Move all to Available")).toBeDisabled();
  });

  test("disabled, nothing takes focus", async ({ mount, page }) => {
    const root = await mount(
      <TransferListHarness disabled defaultValue={["apple"]} />,
    );
    await root.getByLabel("Before").focus();

    await page.keyboard.press("Tab");

    await expect(root.getByLabel("Next")).toBeFocused();
    await expect(button(root, "Move all to Chosen")).toBeDisabled();
  });

  test("display mode shows the chosen labels as text", async ({ mount }) => {
    const root = await mount(
      <TransferListHarness mode="display" defaultValue={["date", "apple"]} />,
    );

    await expect(root.getByRole("listbox")).toHaveCount(0);
    await expect(root.locator(".gridkit-forms-transfer-list")).toContainText(
      "Date",
    );
    await expect(root.locator(".gridkit-forms-transfer-list")).toContainText(
      "Apple",
    );
  });

  test("a form submits each chosen key in the chosen list's order", async ({
    mount,
  }) => {
    const root = await mount(
      <TransferListHarness
        name="fruits"
        orderable
        defaultValue={["date", "apple"]}
      />,
    );

    await button(root, "Submit").click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["fruits", "date"],
        ["fruits", "apple"],
      ]),
    );

    await option(available(root), "Banana").dblclick();
    await button(root, "Submit").click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["fruits", "date"],
        ["fruits", "apple"],
        ["fruits", "banana"],
      ]),
    );
  });

  test("a required list refuses an empty submit and takes focus", async ({
    mount,
  }) => {
    const root = await mount(<TransferListHarness required name="fruits" />);

    await button(root, "Submit").click();

    await expect(root.getByTestId("submitted")).toHaveText("none");
    await expect(chosen(root)).toHaveAttribute("aria-required", "true");
    await expect(
      root.getByRole("group", { name: "Fruit" }).locator(":focus"),
    ).toHaveCount(1);
  });

  test("focus entering and leaving the whole list fires onFocus and onBlur once", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TransferListHarness defaultValue={["apple"]} />);
    await root.getByLabel("Before").focus();
    await clearEvents(root);

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(button(root, "Move all to Available")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(option(chosen(root), "Apple")).toBeFocused();
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("Next")).toBeFocused();
    await expect(eventItems(root)).toHaveText(["onFocus", "onBlur"]);
  });

  test("in a right-to-left page the arrows between the lists point the other way", async ({
    mount,
  }) => {
    const root = await mount(<TransferListHarness dir="rtl" orderable />);
    const transform = (name: string) =>
      button(root, name)
        .locator("svg")
        .evaluate((svg) => getComputedStyle(svg).transform);

    expect(await transform("Move all to Chosen")).toBe(
      "matrix(-1, 0, 0, 1, 0, 0)",
    );
    expect(await transform("Move up")).toBe("none");
  });

  test("on a narrow container the lists stack, the arrows turned", async ({
    mount,
  }) => {
    const root = await mount(
      <TransferListHarness width="20rem" defaultValue={["apple"]} />,
    );
    const top = await available(root).boundingBox();
    const bottom = await chosen(root).boundingBox();

    expect(top).not.toBeNull();
    expect(bottom).not.toBeNull();
    expect(bottom?.y ?? 0).toBeGreaterThan((top?.y ?? 0) + (top?.height ?? 0));
    const turn = await button(root, "Move all to Chosen")
      .locator("svg")
      .evaluate((svg) => getComputedStyle(svg).transform);
    expect(turn).not.toBe("none");
  });

  test("a form's reset puts back the default value", async ({ mount }) => {
    const root = await mount(
      <TransferListHarness name="fruit" defaultValue={["apple"]} />,
    );
    await option(available(root), "Banana").dblclick();
    await expect(option(chosen(root), "Banana")).toBeVisible();

    await button(root, "Reset").click();
    await expect(option(chosen(root), "Banana")).toHaveCount(0);
    await expect(option(chosen(root), "Apple")).toBeVisible();
    await expect(option(available(root), "Banana")).toBeVisible();
  });
});

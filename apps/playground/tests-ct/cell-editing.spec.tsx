// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import CellEditGrid, { type CellEditGridProps } from "./support/CellEditGrid";

const DATE_FIELD_TAKES_NO_TYPING =
  "WebKit on Linux sets a date field only from its picker, ignoring typed digits";

async function mountEditing(
  mount: Parameters<typeof mountGrid>[0],
  editCell: CellEditGridProps["editCell"],
  props: Omit<CellEditGridProps, "editCell"> = {},
): Promise<MountResult> {
  return mountGrid(
    mount,
    <CellEditGrid editCell={editCell} label="Editing" {...props} />,
    { width: 900 },
  );
}

function row(root: MountResult, rowId: string): Locator {
  return root.locator(`tbody tr[data-gridkit-row-id="${rowId}"]`);
}

function cell(root: MountResult, rowId: string, columnId: string): Locator {
  return row(root, rowId).locator(`td[data-gridkit-column="${columnId}"]`);
}

/** Runs one of `CellEditGrid`'s buttons, which leave focus where it is. */
async function press(
  root: MountResult,
  button: "start-edit" | "type-into-cell" | "commit-edit" | "cancel-edit",
): Promise<void> {
  await root.getByTestId(button).click();
}

async function commitsOf(root: MountResult): Promise<unknown[]> {
  return JSON.parse(
    (await root.getByTestId("commits").textContent()) ?? "[]",
  ) as unknown[];
}

/** How many times the row's cells have been drawn — see `CellEditGrid`. */
async function rendersOf(root: MountResult, rowId: string): Promise<number> {
  return Number(
    await row(root, rowId)
      .locator("[data-renders]")
      .getAttribute("data-renders"),
  );
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("not laid out");
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
}

async function selectionOf(field: Locator): Promise<[number, number]> {
  return field.evaluate((element: HTMLInputElement) => [
    element.selectionStart ?? -1,
    element.selectionEnd ?? -1,
  ]);
}

test.describe("drawing the editor", () => {
  test("draws it in the cell being edited, over its content, at the cell's size", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    const target = cell(root, "b", "name");
    const cellBefore = await boxOf(target);
    const rowBefore = await boxOf(row(root, "b"));

    await press(root, "start-edit");

    const field = target.getByRole("textbox", { name: "Name" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Bravo");
    await expect(target).toHaveClass(/\bis-editing\b/);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);
    expect(await boxOf(target)).toEqual(cellBefore);
    expect(await boxOf(row(root, "b"))).toEqual(rowBefore);
    // Filling the cell inside its borders, over its own content.
    const editor = await boxOf(target.locator(".gridkit-cell-editor"));
    expect(editor.width).toBeGreaterThan(cellBefore.width - 4);
    expect(editor.height).toBeGreaterThan(cellBefore.height - 4);
    await expect(target.locator("[inert]")).toHaveText("Bravo");
    await expect(target.locator("[inert]")).toBeHidden();
  });

  test("starting, typing in and ending an edit re-render only the edited row", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    const before = {
      a: await rendersOf(root, "a"),
      c: await rendersOf(root, "c"),
    };

    await press(root, "start-edit");
    await expect(root.getByRole("textbox", { name: "Name" })).toBeFocused();
    const started = await rendersOf(root, "b");
    await page.keyboard.type("xyz");
    await expect(root.getByRole("textbox", { name: "Name" })).toHaveValue(
      "xyz",
    );

    expect(await rendersOf(root, "b")).toBe(started);
    await press(root, "cancel-edit");
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await rendersOf(root, "a")).toBe(before.a);
    expect(await rendersOf(root, "c")).toBe(before.c);
  });

  test("cancelling puts the cell's content back and reports nothing", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    await press(root, "start-edit");
    await page.keyboard.type("Zulu");

    await press(root, "cancel-edit");

    await expect(cell(root, "b", "name")).toHaveText("Bravo");
    await expect(cell(root, "b", "name")).not.toHaveClass(/\bis-editing\b/);
    expect(await commitsOf(root)).toEqual([]);
  });
});

test.describe("the built-in editors", () => {
  test("a text column edits in a text field with its text selected", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Name" });

    await expect(field).toHaveAttribute("type", "text");
    expect(await selectionOf(field)).toEqual([0, 5]);
    await page.keyboard.type("Ace");
    await press(root, "commit-edit");

    await expect(cell(root, "a", "name")).toHaveText("Ace");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
  });

  test("a number column edits in a text field with a numeric keyboard", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Amount" });

    await expect(field).toHaveAttribute("type", "text");
    await expect(field).toHaveAttribute("inputmode", "decimal");
    await expect(field).toHaveValue("12.5");
    expect(await selectionOf(field)).toEqual([0, 4]);
    await page.keyboard.type("8.25");
    await press(root, "commit-edit");

    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "amount", value: 8.25, previousValue: 12.5 },
    ]);
  });

  test("a number column shows and reads its number in the grid's locale", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "amount" },
      { locale: "de-DE" },
    );
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Amount" });

    await expect(field).toHaveValue("12,5");
    await page.keyboard.type("1234,75");
    await press(root, "commit-edit");

    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "amount", value: 1234.75, previousValue: 12.5 },
    ]);
  });

  test("an edit started by typing holds the character with the caret after it", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "amount" });
    await press(root, "type-into-cell");
    const field = root.getByRole("textbox", { name: "Amount" });

    await expect(field).toBeFocused();
    await expect(field).toHaveValue("7");
    expect(await selectionOf(field)).toEqual([1, 1]);
    await page.keyboard.type("5");
    await expect(field).toHaveValue("75");
  });

  test("a date column edits in a date field holding the local day", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "due" });
    await press(root, "start-edit");
    const field = cell(root, "a", "due").locator("input");

    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("type", "date");
    await expect(field).toHaveAttribute("aria-label", "Due");
    await expect(field).toHaveValue("2024-03-01");
  });

  test("a date-time column edits in a date-time field", async ({ mount }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "updated" });
    await press(root, "start-edit");
    const field = cell(root, "b", "updated").locator("input");

    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("type", "datetime-local");
    await expect(field).toHaveAttribute("aria-label", "Updated");
    await expect(field).toHaveValue("2024-06-15T14:05");
  });

  test("a boolean column edits in a checkbox that toggles without committing", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "done" });
    await press(root, "start-edit");
    const box = root.getByRole("checkbox", { name: "Done" });

    await expect(box).toBeFocused();
    await expect(box).toBeChecked();
    await page.keyboard.press("Space");
    await expect(box).not.toBeChecked();
    expect(await commitsOf(root)).toEqual([]);

    await press(root, "commit-edit");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "done", value: false, previousValue: true },
    ]);
  });
});

test.describe("a custom editor", () => {
  test("draws the column's editTemplate, focused, and commits what it sets", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "status" });
    await press(root, "start-edit");
    const select = cell(root, "b", "status").getByRole("combobox", {
      name: "Status",
    });

    await expect(select).toBeFocused();
    await expect(select).toHaveValue("closed");
    await select.selectOption("open");

    await expect(cell(root, "b", "status")).toHaveText("open");
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      {
        rowId: "b",
        columnId: "status",
        value: "open",
        previousValue: "closed",
      },
    ]);
  });

  test("shows a refused commit's message under the template, for it to describe", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "status" });
    await press(root, "start-edit");
    const select = root.getByRole("combobox", { name: "Status" });

    await select.selectOption("blocked");

    await expect(select).toHaveAccessibleDescription("Say why it is blocked");
    await expect(select).toHaveAttribute("aria-invalid", "true");
    await expect(root.locator(".gridkit-cell-editor")).toHaveClass(
      /\bis-invalid\b/,
    );
    expect(await commitsOf(root)).toEqual([]);
  });
});

test.describe("validation", () => {
  test("a refused commit keeps the editor open, marked and described by its message", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Name" });
    await page.keyboard.press("Delete");

    await press(root, "commit-edit");

    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription("Enter a name");
    await expect(
      cell(root, "b", "name").locator(".gridkit-cell-editor-error"),
    ).toHaveText("Enter a name");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("correcting the value clears the mark, and the next commit goes through", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "amount" });
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Amount" });
    await page.keyboard.type("-2");
    await press(root, "commit-edit");
    await expect(field).toHaveAccessibleDescription("Enter 0 or more");

    await page.keyboard.press("Home");
    await page.keyboard.press("Delete");

    await expect(field).not.toHaveAttribute("aria-invalid");
    await expect(root.locator(".gridkit-cell-editor-error")).toHaveCount(0);
    await press(root, "commit-edit");
    await expect(cell(root, "b", "amount")).toHaveText("2");
    expect(await commitsOf(root)).toEqual([
      { rowId: "b", columnId: "amount", value: 2, previousValue: 3 },
    ]);
  });

  test("text a number column cannot read is refused", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await press(root, "start-edit");
    await page.keyboard.type("12abc");

    await press(root, "commit-edit");

    await expect(
      root.getByRole("textbox", { name: "Amount" }),
    ).toHaveAccessibleDescription("Enter a number");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a date the field cannot read yet is refused rather than committed as blank", async ({
    mount,
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit" && process.platform === "linux",
      DATE_FIELD_TAKES_NO_TYPING,
    );
    const root = await mountEditing(mount, { rowId: "c", columnId: "due" });
    await press(root, "start-edit");
    const field = cell(root, "c", "due").locator("input");
    await expect(field).toBeFocused();

    // The field reports no value, and no change, while the day is partial.
    await page.keyboard.type("03");
    await press(root, "commit-edit");

    await expect(field).toHaveAccessibleDescription("Enter a date");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("the message hangs under the cell without moving the rows", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    const nextRow = await boxOf(row(root, "b"));
    await press(root, "start-edit");
    await page.keyboard.press("Delete");

    await press(root, "commit-edit");

    const message = await boxOf(root.locator(".gridkit-cell-editor-error"));
    const target = await boxOf(cell(root, "a", "name"));
    expect(
      Math.abs(message.y - (target.y + target.height)),
    ).toBeLessThanOrEqual(2);
    expect(await boxOf(row(root, "b"))).toEqual(nextRow);
    // Above the row below: the message is what a point on it hits.
    const hit = await page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest(".gridkit-cell-editor-error") !== null,
      { x: message.x + 4, y: message.y + message.height / 2 },
    );
    expect(hit).toBe(true);
  });
});

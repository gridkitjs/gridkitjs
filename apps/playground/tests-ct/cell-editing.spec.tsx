// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator, Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import { mountGrid, updateGrid } from "./support/mountGrid";
import CellEditGrid, {
  type CellEditGridProps,
  type GridCall,
} from "./support/CellEditGrid";
import { scrollArea } from "./support/scrollport";

async function mountEditing(
  mount: Parameters<typeof mountGrid>[0],
  editCell: CellEditGridProps["editCell"],
  props: Omit<CellEditGridProps, "editCell"> = {},
): Promise<MountResult> {
  return mountGrid(
    mount,
    <CellEditGrid editCell={editCell} label="Editing" {...props} />,
    { width: 1300 },
  );
}

/**
 * Presses each key with `page.keyboard`, where focus is: `locator.press`
 * focuses its element first, which would hide where focus went.
 */
async function pressInTurn(page: Page, keys: readonly string[]) {
  for (const key of keys) {
    await page.keyboard.press(key);
  }
}

/** The grid's live region, which announcements are read from. */
function liveRegion(root: MountResult): Locator {
  return root.locator('[role="status"]').first();
}

/** Row clicks, double-clicks and selection changes — see `CellEditGrid`. */
async function eventsOf(root: MountResult): Promise<string[]> {
  return JSON.parse(
    (await root.getByTestId("events").textContent()) ?? "[]",
  ) as string[];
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

/** A date or date-time editor's segments, in the order they show. */
function segmentsOf(root: MountResult, rowId: string, columnId: string) {
  return cell(root, rowId, columnId).getByRole("spinbutton");
}

/** The texts of a date or date-time editor's segments. */
function segmentValues(
  root: MountResult,
  rowId: string,
  columnId: string,
): Promise<string[]> {
  return segmentsOf(root, rowId, columnId).evaluateAll((inputs) =>
    inputs.map((input) => (input as HTMLInputElement).value),
  );
}

/** A local day or moment as the commits list writes it, in JSON. */
function json(date: Date): string {
  return date.toISOString();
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

  test("a number column edits in a number field with a numeric keyboard", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await press(root, "start-edit");
    const field = root.getByRole("spinbutton", { name: "Amount" });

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
    const field = root.getByRole("spinbutton", { name: "Amount" });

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
    const field = root.getByRole("spinbutton", { name: "Amount" });

    await expect(field).toBeFocused();
    await expect(field).toHaveValue("7");
    expect(await selectionOf(field)).toEqual([1, 1]);
    await page.keyboard.type("5");
    await expect(field).toHaveValue("75");
  });

  test("a date column edits in a date input holding the local day, its first segment focused", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "due" });
    await press(root, "start-edit");

    await expect(
      cell(root, "a", "due").getByRole("group", { name: "Due" }),
    ).toBeVisible();
    await expect(segmentsOf(root, "a", "due").first()).toBeFocused();
    expect(await segmentValues(root, "a", "due")).toEqual(["03", "01", "2024"]);
  });

  test("a date-time column edits in a date-time input holding the wall clock", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "updated" });
    await press(root, "start-edit");

    await expect(
      cell(root, "b", "updated").getByRole("group", { name: "Updated" }),
    ).toBeVisible();
    await expect(segmentsOf(root, "b", "updated").first()).toBeFocused();
    expect(await segmentValues(root, "b", "updated")).toEqual([
      "06",
      "15",
      "2024",
      "2",
      "05",
      "PM",
    ]);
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

test.describe("each built-in editor: start, typed start, commit and cancel", () => {
  test("text: Enter commits what is typed, Escape after a typed start commits nothing", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await page.keyboard.press("F2");
    const field = root.getByRole("textbox", { name: "Name" });
    await expect(field).toHaveValue("Alpha");
    await page.keyboard.type("Ace");
    await page.keyboard.press("Enter");
    await expect(cell(root, "a", "name")).toHaveText("Ace");

    await page.keyboard.press("Z");
    await expect(field).toHaveValue("Z");
    await page.keyboard.press("Escape");

    await expect(cell(root, "a", "name")).toHaveText("Ace");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
  });

  test("number: a typed start replaces the value, Escape puts it back", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await cell(root, "a", "amount").click();
    await page.keyboard.press("9");
    const field = root.getByRole("spinbutton", { name: "Amount" });
    await expect(field).toHaveValue("9");
    await page.keyboard.press("Escape");
    await expect(cell(root, "a", "amount")).toHaveText("12.5");

    await page.keyboard.press("Enter");
    await expect(field).toHaveValue("12.5");
    await page.keyboard.type("7");
    await page.keyboard.press("Enter");

    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "amount", value: 7, previousValue: 12.5 },
    ]);
  });

  test("currency: the decimal separator typed on the cell jumps to the decimals", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "price" });
    await expect(cell(root, "a", "price")).toHaveText("€1,234.50");
    await cell(root, "a", "price").click();

    await page.keyboard.press(".");

    const field = root.getByRole("spinbutton", { name: "Price" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("0.00");
    expect(await selectionOf(field)).toEqual([2, 2]);
    await page.keyboard.type("75");
    await expect(field).toHaveValue("0.75");
    await page.keyboard.press("Enter");

    await expect(cell(root, "a", "price")).toHaveText("€0.75");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "price", value: 0.75, previousValue: 1234.5 },
    ]);
  });

  test("currency: shows and reads its amount in the grid's locale", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "price" },
      { locale: "de-DE" },
    );
    // Intl puts a no-break space before the sign.
    await expect(cell(root, "a", "price")).toHaveText("1.234,50 €");
    await cell(root, "a", "price").click();

    await page.keyboard.press(",");
    const field = root.getByRole("spinbutton", { name: "Price" });
    await expect(field).toHaveValue("0,00");
    await page.keyboard.type("5");
    await page.keyboard.press("Escape");

    await expect(cell(root, "a", "price")).toHaveText("1.234,50 €");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("percent: edits the number shown and commits the fraction", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "share" });
    await cell(root, "a", "share").click();
    await page.keyboard.press("Enter");
    const field = root.getByRole("spinbutton", { name: "Share" });
    await expect(field).toHaveValue("25");
    await page.keyboard.press("Escape");
    expect(await commitsOf(root)).toEqual([]);

    await page.keyboard.press("4");
    await expect(field).toHaveValue("4");
    await page.keyboard.type("0");
    await page.keyboard.press("Enter");

    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "share", value: 0.4, previousValue: 0.25 },
    ]);
  });

  test("date: a digit typed on the cell types into its first segment", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "due" });
    await cell(root, "a", "due").click();

    await page.keyboard.press("4");

    expect(await segmentValues(root, "a", "due")).toEqual(["04", "01", "2024"]);
    await page.keyboard.press("Escape");
    await expect(cell(root, "a", "due")).toBeFocused();
    expect(await commitsOf(root)).toEqual([]);

    await page.keyboard.press("4");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      {
        rowId: "a",
        columnId: "due",
        value: json(new Date(2024, 3, 1)),
        previousValue: json(new Date(2024, 2, 1)),
      },
    ]);
  });

  test("date-time: a digit typed on the cell types into its first segment", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "updated" });
    await cell(root, "b", "updated").click();

    await page.keyboard.press("7");
    expect(await segmentValues(root, "b", "updated")).toEqual([
      "07",
      "15",
      "2024",
      "2",
      "05",
      "PM",
    ]);
    await page.keyboard.press("Escape");
    expect(await commitsOf(root)).toEqual([]);

    await page.keyboard.press("F2");
    await expect(segmentsOf(root, "b", "updated").first()).toBeFocused();
    await page.keyboard.type("9");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      {
        rowId: "b",
        columnId: "updated",
        value: json(new Date(2024, 8, 15, 14, 5)),
        previousValue: json(new Date(2024, 5, 15, 14, 5)),
      },
    ]);
  });

  test("boolean: Space toggles, Escape cancels and Enter commits", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "done" });
    await cell(root, "b", "done").click();
    await page.keyboard.press("Enter");
    const box = root.getByRole("checkbox", { name: "Done" });
    await expect(box).not.toBeChecked();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked();
    await page.keyboard.press("Escape");
    expect(await commitsOf(root)).toEqual([]);

    await page.keyboard.press("F2");
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");

    await expect(cell(root, "b", "done")).toBeFocused();
    expect(await commitsOf(root)).toEqual([
      { rowId: "b", columnId: "done", value: true, previousValue: false },
    ]);
  });

  test("options: a select of them, which Enter commits while its list is closed", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "level" });
    await cell(root, "a", "level").click();
    await page.keyboard.press("Enter");
    const select = root.getByRole("combobox", { name: "Level" });
    await expect(select).toBeFocused();
    await expect(select).toHaveText("Low");

    await page.keyboard.press("Enter");

    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    await expect(cell(root, "a", "level")).toBeFocused();
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a valueParser column edits its text, which the parser reads on commit", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "code" });
    await cell(root, "a", "code").click();

    await page.keyboard.press("q");
    const field = root.getByRole("textbox", { name: "Code" });
    await expect(field).toHaveValue("q");
    await page.keyboard.type("z ");
    await page.keyboard.press("Enter");

    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "code", value: "QZ", previousValue: "AX" },
    ]);
  });
});

test.describe("an editor with a popup", () => {
  test("a select's list opens on Alt+ArrowDown, Enter picks in it and the next Enter commits", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "level" });
    await cell(root, "a", "level").click();
    await page.keyboard.press("Enter");
    const select = root.getByRole("combobox", { name: "Level" });

    await page.keyboard.press("Alt+ArrowDown");
    await expect(page.getByRole("listbox")).toBeVisible();
    await pressInTurn(page, ["ArrowDown", "Enter"]);

    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(select).toBeFocused();
    await expect(select).toHaveText("High");
    expect(await commitsOf(root)).toEqual([]);

    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "level", value: "high", previousValue: "low" },
    ]);
  });

  test("Escape closes a select's list and leaves the edit open; the next Escape cancels", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "level" });
    await cell(root, "a", "level").click();
    await page.keyboard.press("Enter");
    const select = root.getByRole("combobox", { name: "Level" });

    await select.click();
    await page.getByRole("option", { name: "Urgent" }).click();
    await expect(select).toHaveText("Urgent");
    await page.keyboard.press("u");
    await expect(page.getByRole("listbox")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);
    await page.keyboard.press("Escape");

    await expect(cell(root, "a", "level")).toHaveText("Low");
    await expect(cell(root, "a", "level")).toBeFocused();
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a day picked in a date's calendar stays in the editor, for Enter to commit", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "due" });
    await cell(root, "b", "due").click();
    await page.keyboard.press("Enter");
    await cell(root, "b", "due")
      .getByRole("button", { name: "Choose date" })
      .click();
    const calendar = page.getByRole("dialog", { name: "Choose date" });

    await calendar
      .getByRole("gridcell", { name: "Thursday, June 20, 2024" })
      .click();

    await expect(calendar).toHaveCount(0);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);
    expect(await segmentValues(root, "b", "due")).toEqual(["06", "20", "2024"]);
    await segmentsOf(root, "b", "due").first().focus();
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      {
        rowId: "b",
        columnId: "due",
        value: json(new Date(2024, 5, 20)),
        previousValue: json(new Date(2024, 5, 15)),
      },
    ]);
  });

  test("keys in a date's calendar are the calendar's: Escape closes it, the next Escape cancels", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "due" });
    await cell(root, "b", "due").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Alt+ArrowDown");
    const calendar = page.getByRole("dialog", { name: "Choose date" });
    await expect(calendar).toBeVisible();

    await pressInTurn(page, ["ArrowRight", "Enter"]);
    await expect(calendar).toHaveCount(0);
    expect(await segmentValues(root, "b", "due")).toEqual(["06", "16", "2024"]);
    await page.keyboard.press("Alt+ArrowDown");
    await expect(calendar).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(calendar).toHaveCount(0);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);

    await page.keyboard.press("Escape");

    await expect(cell(root, "b", "due")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([]);
  });

  test("clicking another cell with a date's calendar open commits the edit", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "due" });
    await cell(root, "b", "due").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Alt+ArrowDown");
    await pressInTurn(page, ["ArrowRight", "Enter"]);
    await page.keyboard.press("Alt+ArrowDown");
    await expect(
      page.getByRole("dialog", { name: "Choose date" }),
    ).toBeVisible();

    await cell(root, "a", "name").click();

    await expect(cell(root, "a", "name")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      {
        rowId: "b",
        columnId: "due",
        value: json(new Date(2024, 5, 16)),
        previousValue: json(new Date(2024, 5, 15)),
      },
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
    const field = root.getByRole("spinbutton", { name: "Amount" });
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

  test("text a number field holds but cannot read is refused", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await press(root, "start-edit");
    const field = root.getByRole("spinbutton", { name: "Amount" });
    // The field refuses letters; a sign alone it holds, and reads as no number.
    await page.keyboard.type("1a");
    await expect(field).toHaveValue("1");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("-");

    await press(root, "commit-edit");

    await expect(field).toHaveAccessibleDescription("Enter a number");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a date the input cannot read yet is refused rather than committed as blank", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "c", columnId: "due" });
    await press(root, "start-edit");
    await expect(segmentsOf(root, "c", "due").first()).toBeFocused();

    await page.keyboard.type("03");
    await press(root, "commit-edit");

    await expect(
      cell(root, "c", "due").getByRole("group", { name: "Due" }),
    ).toHaveAccessibleDescription("Enter a date");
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

test.describe("starting an edit", () => {
  test("F2 starts one on an editable cell, its text selected, and does nothing on another", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    await cell(root, "b", "name").click();

    await page.keyboard.press("F2");

    const field = root.getByRole("textbox", { name: "Name" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Bravo");
    expect(await selectionOf(field)).toEqual([0, 5]);

    await pressInTurn(page, ["Escape", "ArrowLeft", "F2"]);
    await expect(cell(root, "b", "id")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
  });

  test("Enter starts one on an editable cell without selecting, and selects on another", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "b", columnId: "name" },
      { selectable: { rows: "single", cells: "single" } },
    );
    // Reached by keys, which select nothing on the way.
    await root.getByTestId("before-grid").click();
    await pressInTurn(page, ["Tab", "ArrowDown", "ArrowDown", "ArrowRight"]);
    await expect(cell(root, "b", "name")).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(root.getByRole("textbox", { name: "Name" })).toBeFocused();
    expect(await eventsOf(root)).toEqual([]);

    await pressInTurn(page, ["Escape", "ArrowLeft", "Enter"]);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await eventsOf(root)).toEqual([
      "rowSelection b",
      "cellSelection b/id",
    ]);
  });

  test("a typed character starts a text or number field on it, the caret after it", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "amount" });
    await cell(root, "b", "amount").click();

    await page.keyboard.press("4");

    const field = root.getByRole("spinbutton", { name: "Amount" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("4");
    expect(await selectionOf(field)).toEqual([1, 1]);
    await pressInTurn(page, ["2", "Enter"]);
    expect(await commitsOf(root)).toEqual([
      { rowId: "b", columnId: "amount", value: 42, previousValue: 3 },
    ]);
  });

  test("AltGr, reported as Ctrl and Alt, types a character too", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();

    await page.keyboard.press("Control+Alt+q");

    await expect(root.getByRole("textbox", { name: "Name" })).toHaveValue("q");
  });

  test("typing, Space and a Ctrl shortcut start nothing where typing does not edit", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    for (const columnId of ["done", "level", "status", "id"]) {
      await cell(root, "a", columnId).click();
      await page.keyboard.press("x");
      await expect(cell(root, "a", columnId)).toBeFocused();
    }
    await cell(root, "a", "name").click();
    await pressInTurn(page, ["Space", "Control+b"]);

    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    await expect(cell(root, "a", "name")).toBeFocused();
  });

  test("Backspace and Delete start an empty text or date editor, and nothing on a checkbox, a select or a template", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();

    await page.keyboard.press("Backspace");
    const name = root.getByRole("textbox", { name: "Name" });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(cell(root, "a", "name")).toHaveText("Alpha");

    await cell(root, "a", "due").click();
    await page.keyboard.press("Delete");
    await expect(segmentsOf(root, "a", "due").first()).toBeFocused();
    expect(await segmentValues(root, "a", "due")).toEqual(["", "", ""]);
    await page.keyboard.press("Escape");

    // Delete alone: Backspace that starts nothing is left to the browser,
    // and WebKit takes it for going back a page.
    for (const columnId of ["done", "level", "status"]) {
      await cell(root, "a", columnId).click();
      await page.keyboard.press("Delete");
      await expect(cell(root, "a", columnId)).toBeFocused();
    }
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a double-click starts one, selects once and is not reported as the row's", async ({
    mount,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "b", columnId: "name" },
      { selectable: { rows: "multiple", toggleOnClick: true } },
    );

    await cell(root, "b", "name").dblclick();

    await expect(root.getByRole("textbox", { name: "Name" })).toBeFocused();
    await expect(row(root, "b")).toHaveAttribute("aria-selected", "true");
    expect(await eventsOf(root)).toEqual([
      "rowSelection b",
      "rowClick b",
      "rowClick b",
    ]);
  });

  test("a double-click on a cell that cannot be edited is the row's, as before", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });

    await cell(root, "b", "id").dblclick();

    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await eventsOf(root)).toEqual([
      "rowClick b",
      "rowClick b",
      "rowDoubleClick b",
    ]);
  });

  test("an editable cell names Enter and F2 among its shortcuts", async ({
    mount,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { selectable: { cells: "single" }, contextMenu: true },
    );

    await expect(cell(root, "a", "name")).toHaveAttribute(
      "aria-keyshortcuts",
      "Space Enter F2 Shift+F10",
    );
    await expect(cell(root, "a", "id")).toHaveAttribute(
      "aria-keyshortcuts",
      "Space Enter Shift+F10",
    );
  });

  test("without selection, only an editable cell has shortcuts", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });

    await expect(cell(root, "a", "name")).toHaveAttribute(
      "aria-keyshortcuts",
      "Enter F2",
    );
    await expect(cell(root, "a", "id")).not.toHaveAttribute(
      "aria-keyshortcuts",
    );
  });
});

test.describe("ending an edit by key", () => {
  test("Enter commits and gives focus back to the cell, where the arrows work at once", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();

    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");
    await page.keyboard.press("Enter");

    await expect(cell(root, "a", "name")).toBeFocused();
    await expect(cell(root, "a", "name")).toHaveText("Ace");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
    await page.keyboard.press("ArrowRight");
    await expect(cell(root, "a", "amount")).toBeFocused();
  });

  test("Enter on a refused value keeps the editor open and announces why", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();

    await pressInTurn(page, ["Enter", "Delete", "Enter"]);

    const field = root.getByRole("textbox", { name: "Name" });
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(liveRegion(root)).toHaveText("Enter a name");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("Escape cancels, gives focus back to the cell and keeps the selection", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { selectable: { rows: "single" } },
    );
    await cell(root, "a", "name").click();
    await expect(row(root, "a")).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Enter");
    await page.keyboard.type("Zed");
    await page.keyboard.press("Escape");

    await expect(cell(root, "a", "name")).toBeFocused();
    await expect(cell(root, "a", "name")).toHaveText("Alpha");
    await expect(row(root, "a")).toHaveAttribute("aria-selected", "true");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("Tab commits and opens the next editable cell's editor, Shift+Tab the previous one's", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");

    await page.keyboard.press("Tab");

    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await expect(amount).toBeFocused();
    expect(await selectionOf(amount)).toEqual([0, 4]);
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);

    await page.keyboard.press("Shift+Tab");

    const name = root.getByRole("textbox", { name: "Name" });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Ace");
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);
  });

  test("Tab on a refused value stays in the editor", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "amount" });
    await cell(root, "a", "amount").click();

    await page.keyboard.press("Enter");
    await page.keyboard.type("-1");
    await page.keyboard.press("Tab");

    await expect(
      root.getByRole("spinbutton", { name: "Amount" }),
    ).toBeFocused();
    await expect(liveRegion(root)).toHaveText("Enter 0 or more");
  });

  test("Tab past the row's last editable cell commits and leaves the grid", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "done" });
    await cell(root, "a", "done").click();
    await pressInTurn(page, ["Enter", "Space", "Tab"]);
    await expect(root.getByRole("combobox", { name: "Status" })).toBeFocused();

    await page.keyboard.press("Tab");

    await expect(root.getByTestId("after-grid")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "done", value: false, previousValue: true },
    ]);
    // The tab stop stays on the cell Tab left from.
    await expect(cell(root, "a", "status")).toHaveAttribute("tabindex", "0");
  });

  test("Shift+Tab before the row's first editable cell commits and leaves the grid backwards", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");

    await page.keyboard.press("Shift+Tab");

    await expect(root.getByTestId("before-grid")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
  });

  test("Shift+Tab out of the grid on a refused value comes back to the editor", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();

    await pressInTurn(page, ["Enter", "Delete", "Shift+Tab"]);

    const name = root.getByRole("textbox", { name: "Name" });
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(liveRegion(root)).toHaveText("Enter a name");
    await page.keyboard.type("Ada");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ada", previousValue: "Alpha" },
    ]);
  });

  test("every other key stays in the editor", async ({ mount, page }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");

    await pressInTurn(page, ["Home", "x", "ArrowDown", "PageDown", "F2"]);

    const name = root.getByRole("textbox", { name: "Name" });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("xAlpha");

    await page.keyboard.press("Escape");
    await cell(root, "a", "done").click();
    await page.keyboard.press("Enter");
    const done = root.getByRole("checkbox", { name: "Done" });
    await expect(done).toBeFocused();
    await pressInTurn(page, ["ArrowDown", "ArrowLeft", "Space"]);
    await expect(done).toBeFocused();
    await expect(done).not.toBeChecked();
  });

  test("Shift+F10 and a right-click in an editor open no grid menu", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { contextMenu: true },
    );
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    const field = root.getByRole("textbox", { name: "Name" });

    await page.keyboard.press("Shift+F10");
    await field.click({ button: "right" });

    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(field).toBeFocused();
  });

  test("a template's own commit gives focus back to the cell", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "status" });
    await cell(root, "b", "status").click();
    await page.keyboard.press("Enter");
    const select = root.getByRole("combobox", { name: "Status" });
    await expect(select).toBeFocused();

    await select.selectOption("open");

    await expect(cell(root, "b", "status")).toBeFocused();
    await expect(cell(root, "b", "status")).toHaveText("open");
  });

  test("an edit ended through the ref gives focus back to the cell", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    await press(root, "start-edit");
    await expect(root.getByRole("textbox", { name: "Name" })).toBeFocused();

    await press(root, "cancel-edit");

    await expect(cell(root, "b", "name")).toBeFocused();
  });
});

test.describe("focus leaving the editor", () => {
  test("clicking another cell commits, and the click selects as it would", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { selectable: { rows: "single" } },
    );
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");

    await cell(root, "b", "amount").click();

    await expect(cell(root, "b", "amount")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    await expect(row(root, "b")).toHaveAttribute("aria-selected", "true");
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
  });

  test("clicking outside the grid commits", async ({ mount, page }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");

    await root.getByTestId("after-grid").click();

    await expect(root.getByTestId("after-grid")).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      { rowId: "a", columnId: "name", value: "Ace", previousValue: "Alpha" },
    ]);
  });

  test("a refused commit leaves the editor open and marked, focus where it went", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await cell(root, "a", "name").click();
    await pressInTurn(page, ["Enter", "Delete"]);

    await root.getByTestId("after-grid").click();

    await expect(root.getByTestId("after-grid")).toBeFocused();
    await expect(root.getByRole("textbox", { name: "Name" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(liveRegion(root)).toHaveText("Enter a name");
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a click or double-click in the editor is the editor's", async ({
    mount,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "b", columnId: "name" },
      { selectable: { rows: "single", cells: "single" } },
    );
    await press(root, "start-edit");
    const field = root.getByRole("textbox", { name: "Name" });

    await field.click();
    await field.dblclick();

    await expect(field).toBeFocused();
    expect(await eventsOf(root)).toEqual([]);
  });

  test("a press beside a checkbox editor leaves focus on it", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "done" });
    await press(root, "start-edit");
    const done = root.getByRole("checkbox", { name: "Done" });
    await expect(done).toBeFocused();
    const editor = await boxOf(root.locator(".gridkit-cell-editor"));

    await page.mouse.click(
      editor.x + editor.width - 4,
      editor.y + editor.height / 2,
    );

    await expect(done).toBeFocused();
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(1);
  });
});

test("a template's editor focused on a plain element with a tabindex keeps focus as the tab stop moves to its cell", async ({
  mount,
  page,
}) => {
  const root = await mountEditing(
    mount,
    { rowId: "a", columnId: "done" },
    { statusEditor: "div" },
  );
  await cell(root, "a", "done").click();
  await page.keyboard.press("Enter");
  await expect(cell(root, "a", "done").getByRole("checkbox")).toBeFocused();

  await page.keyboard.press("Tab");

  const editor = root.getByTestId("status-editor");
  await expect(editor).toBeFocused();
  await expect(cell(root, "a", "status")).toHaveAttribute("tabindex", "0");
  await page.keyboard.press("ArrowDown");
  await expect(editor).toHaveText("closed");
  await expect(editor).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cell(root, "a", "status")).toHaveText("closed");
  await expect(cell(root, "a", "status")).toBeFocused();
});

test.describe("scrolling away from an editor", () => {
  /** A virtualized grid of 203 rows, about six of them on screen, editing `r5`'s name. */
  function mountScrolling(
    mount: Parameters<typeof mountGrid>[0],
    props: Omit<CellEditGridProps, "editCell"> = {},
  ): Promise<MountResult> {
    return mountEditing(
      mount,
      { rowId: "r5", columnId: "name" },
      { extraRows: 200, virtualized: true, height: 240, ...props },
    );
  }

  /** Scrolls the rows to `top` and lets the virtualizer draw what is there. */
  async function scrollRowsTo(root: MountResult, top: number): Promise<void> {
    await scrollArea(root).evaluate((area, scrollTop) => {
      area.scrollTop = scrollTop;
      return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    }, top);
  }

  /**
   * The rows on screen, each with how far down the rows it starts, and the
   * height of everything the area scrolls.
   */
  function rowsOnScreen(
    root: MountResult,
  ): Promise<{ height: number; rows: [string, number][] }> {
    return scrollArea(root).evaluate((area) => {
      const box = area.getBoundingClientRect();
      const rows = Array.from(
        area.querySelectorAll<HTMLElement>("tbody tr[data-gridkit-row-id]"),
      )
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.bottom > box.top && rect.top < box.bottom;
        })
        .map((element): [string, number] => [
          element.dataset.gridkitRowId ?? "",
          Math.round(
            element.getBoundingClientRect().top - box.top + area.scrollTop,
          ),
        ]);
      return { height: Math.round(area.scrollHeight), rows };
    });
  }

  /** `rowsOnScreen` once the rows just mounted are measured and placed. */
  async function settledRowsOnScreen(
    root: MountResult,
  ): Promise<{ height: number; rows: [string, number][] }> {
    let last = await rowsOnScreen(root);
    for (let attempt = 0; attempt < 10; attempt++) {
      await scrollArea(root).evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
      );
      const next = await rowsOnScreen(root);
      if (JSON.stringify(next) === JSON.stringify(last)) {
        return next;
      }
      last = next;
    }
    return last;
  }

  /**
   * Types into `r5`'s name, then waits two frames: Firefox scrolls a field's
   * caret into view a moment after the key that moved it, which would undo a
   * scroll made straight after typing.
   */
  async function startTyping(root: MountResult, page: Page): Promise<Locator> {
    await cell(root, "r5", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Ace");
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }),
    );
    return root.getByRole("textbox", { name: "Name" });
  }

  test("the editor stays drawn with its text and focus, the rows where they were", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    // Measured once without an edit, so the pass with one reads the same
    // heights.
    await scrollRowsTo(root, 5000);
    const unedited = await settledRowsOnScreen(root);
    await scrollRowsTo(root, 0);
    const name = await startTyping(root, page);
    const startedAt = await rowsOnScreen(root);
    const startTop = await scrollArea(root).evaluate((area) => area.scrollTop);

    await scrollRowsTo(root, 5000);

    await expect(row(root, "r5")).toHaveCount(1);
    await expect(row(root, "r5")).not.toBeInViewport();
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Ace");
    await expect.poll(() => rowsOnScreen(root)).toEqual(unedited);

    await scrollRowsTo(root, startTop);

    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Ace");
    expect(await rowsOnScreen(root)).toEqual(startedAt);
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      { rowId: "r5", columnId: "name", value: "Ace", previousValue: "Row 5" },
    ]);
  });

  test("a key pressed in the editor brings it back into view", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    const name = await startTyping(root, page);
    await scrollRowsTo(root, 5000);
    await expect(cell(root, "r5", "name")).not.toBeInViewport();

    await page.keyboard.press("d");

    await expect(cell(root, "r5", "name")).toBeInViewport();
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Aced");
  });

  test("Enter commits and gives focus back to the cell, in view", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    await startTyping(root, page);
    await scrollRowsTo(root, 5000);

    await page.keyboard.press("Enter");

    await expect(cell(root, "r5", "name")).toBeFocused();
    await expect(cell(root, "r5", "name")).toBeInViewport();
    await expect(cell(root, "r5", "name")).toHaveText("Ace");
  });

  test("an edit ended through the ref gives focus back to the cell, in view", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    await startTyping(root, page);
    await scrollRowsTo(root, 5000);

    await press(root, "cancel-edit");

    await expect(cell(root, "r5", "name")).toBeFocused();
    await expect(cell(root, "r5", "name")).toBeInViewport();
    await expect(cell(root, "r5", "name")).toHaveText("Row 5");
  });

  test("an edit ended by focus leaving lets the row go", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    await startTyping(root, page);
    await scrollRowsTo(root, 5000);

    await root.getByTestId("after-grid").click();

    await expect(row(root, "r5")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([
      { rowId: "r5", columnId: "name", value: "Ace", previousValue: "Row 5" },
    ]);
  });

  test("a row removed while scrolled away cancels its edit and leaves the grid where it was", async ({
    mount,
    page,
  }) => {
    const root = await mountScrolling(mount);
    const scrollTop = () => scrollArea(root).evaluate((area) => area.scrollTop);
    await startTyping(root, page);
    await scrollRowsTo(root, 5000);
    const scrolledTo = await scrollTop();

    await root.getByTestId("remove-row").click();

    await expect(row(root, "r5")).toHaveCount(0);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    await settledRowsOnScreen(root);
    // Within the height of the row taken out above the rows on screen, which
    // a browser that anchors scrolling to them takes off the scroll position.
    expect(Math.abs((await scrollTop()) - scrolledTo)).toBeLessThan(60);
    expect(await commitsOf(root)).toEqual([]);
  });

  test("unmounting with the row kept drawn reports no error", async ({
    mount,
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    const root = await mountScrolling(mount);
    await startTyping(root, page);
    await scrollRowsTo(root, 5000);
    await expect(row(root, "r5")).toHaveCount(1);

    await root.unmount();

    expect(errors).toEqual([]);
  });
});

/** The ids of the data rows drawn, in order. */
function rowIdsOf(root: MountResult): Promise<string[]> {
  return root
    .locator("tbody tr[data-gridkit-row-id]")
    .evaluateAll((rows) =>
      rows.map((element) => element.getAttribute("data-gridkit-row-id") ?? ""),
    );
}

/** Clicks one of `CellEditGrid`'s buttons, which leave focus where it is. */
async function clickButton(root: MountResult, testId: string): Promise<void> {
  await root.getByTestId(testId).click();
}

/** Opens `rowId`'s name with Enter and types "Ace" over it. */
async function typeAce(root: MountResult, page: Page, rowId = "a") {
  await cell(root, rowId, "name").click();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Ace");
}

/** `rowId`'s name editor. */
function nameEditor(root: MountResult, rowId = "a"): Locator {
  return cell(root, rowId, "name").getByRole("textbox", { name: "Name" });
}

/** Expects the edit gone, nothing committed, and focus on `focused`. */
async function expectCancelled(
  root: MountResult,
  focused: Locator,
): Promise<void> {
  await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
  await expect(focused).toBeFocused();
  expect(await commitsOf(root)).toEqual([]);
}

const ACE_OVER_ALPHA = {
  rowId: "a",
  columnId: "name",
  value: "Ace",
  previousValue: "Alpha",
};

/** Two rows a page: `a` and `b` on the first, `c` alone on the second. */
const TWO_A_PAGE = {
  paginated: true,
  defaultPagination: { pageIndex: 0, pageSize: 2 },
} as const;

const NAME_LAST = [
  "id",
  "amount",
  "price",
  "share",
  "level",
  "code",
  "due",
  "updated",
  "done",
  "status",
  "name",
];

test.describe("the grid changing under an edit", () => {
  const kept: readonly {
    readonly change: string;
    readonly call: GridCall;
    readonly check?: (root: MountResult) => Promise<void>;
  }[] = [
    {
      change: "a sort that keeps the row on the page",
      call: {
        method: "setColumnSort",
        args: [[{ columnId: "amount", direction: "desc" }]],
      },
      check: async (root) => {
        expect(await rowIdsOf(root)).toEqual(["c", "a", "b"]);
      },
    },
    {
      change: "a filter the row passes",
      call: {
        method: "setFilter",
        args: [[{ kind: "text", columnId: "name", query: "%l%" }]],
      },
      check: async (root) => {
        expect(await rowIdsOf(root)).toEqual(["a", "c"]);
      },
    },
    {
      change: "grouping that leaves the row's group expanded",
      call: { method: "setGroupBy", args: [[{ columnId: "level" }]] },
      check: async (root) => {
        await expect(root.locator("tbody tr[data-gridkit-group]")).toHaveCount(
          2,
        );
      },
    },
    {
      change: "hiding another column",
      call: { method: "hideColumns", args: [["amount"]] },
    },
    {
      change: "reordering the column",
      call: { method: "setColumnOrder", args: [NAME_LAST] },
      check: async (root) => {
        await expect(row(root, "a").locator("td").last()).toHaveAttribute(
          "data-gridkit-column",
          "name",
        );
      },
    },
    {
      change: "pinning the column",
      call: { method: "pinColumn", args: ["name", "end"] },
      check: async (root) => {
        await expect(cell(root, "a", "name")).toHaveClass(/is-pinned-end/);
      },
    },
    {
      change: "resizing the column",
      call: { method: "setColumnSizing", args: [{ name: 220 }] },
      check: async (root) => {
        const editor = await boxOf(
          cell(root, "a", "name").locator(".gridkit-cell-editor"),
        );
        expect(editor.width).toBeGreaterThan(200);
      },
    },
    {
      change: "a restore that keeps the cell",
      call: {
        method: "restoreState",
        args: [
          {
            columnSort: [{ columnId: "amount", direction: "desc" }],
            columnVisibility: { amount: false },
          },
        ],
      },
    },
    {
      change: "a selection change",
      call: { method: "selectRows", args: [["b"]] },
    },
  ];

  for (const { change, call, check } of kept) {
    test(`${change} keeps the edit, its text and focus`, async ({
      mount,
      page,
    }) => {
      const root = await mountEditing(
        mount,
        { rowId: "a", columnId: "name" },
        { calls: { change: call } },
      );
      await typeAce(root, page);

      await clickButton(root, "change");

      await expect(nameEditor(root)).toBeFocused();
      await expect(nameEditor(root)).toHaveValue("Ace");
      await check?.(root);
      await page.keyboard.press("Enter");
      expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
    });
  }

  const cancelled: readonly {
    readonly change: string;
    readonly call: GridCall;
    readonly props?: Omit<CellEditGridProps, "editCell">;
    /** The cell that takes focus: the tab stop, clamped into what is left. */
    readonly focused: readonly [rowId: string, columnId: string];
  }[] = [
    {
      change: "a page change",
      call: { method: "nextPage", args: [] },
      props: TWO_A_PAGE,
      focused: ["c", "name"],
    },
    {
      change: "a sort that takes the row off the page",
      call: {
        method: "setColumnSort",
        args: [[{ columnId: "name", direction: "desc" }]],
      },
      props: TWO_A_PAGE,
      focused: ["c", "name"],
    },
    {
      change: "a filter the row fails",
      call: {
        method: "setFilter",
        args: [[{ kind: "text", columnId: "name", query: "Bravo" }]],
      },
      focused: ["b", "name"],
    },
    {
      change: "hiding the column",
      call: { method: "hideColumns", args: [["name"]] },
      focused: ["a", "amount"],
    },
    {
      change: "a restore that hides the column",
      call: {
        method: "restoreState",
        args: [{ columnVisibility: { name: false } }],
      },
      focused: ["a", "amount"],
    },
  ];

  for (const { change, call, props, focused } of cancelled) {
    test(`${change} cancels the edit, unreported, focus going to the tab stop`, async ({
      mount,
      page,
    }) => {
      const root = await mountEditing(
        mount,
        { rowId: "a", columnId: "name" },
        { ...props, calls: { change: call } },
      );
      await typeAce(root, page);

      await clickButton(root, "change");

      await expectCancelled(root, cell(root, ...focused));
    });
  }

  test("a filter sending the grid back to the first page cancels an edit on a later one", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "c", columnId: "name" },
      {
        ...TWO_A_PAGE,
        calls: {
          "next-page": { method: "nextPage", args: [] },
          change: {
            method: "setFilter",
            args: [[{ kind: "text", columnId: "name", query: "%a%" }]],
          },
        },
      },
    );
    await clickButton(root, "next-page");
    await typeAce(root, page, "c");

    await clickButton(root, "change");

    await expectCancelled(root, cell(root, "a", "name"));
  });

  test("a controlled page change cancels the edit", async ({ mount, page }) => {
    const editCell = { rowId: "a", columnId: "name" };
    const root = await mountEditing(mount, editCell, {
      paginated: true,
      pagination: { pageIndex: 0, pageSize: 2 },
    });
    await typeAce(root, page);

    await updateGrid(
      root,
      <CellEditGrid
        editCell={editCell}
        label="Editing"
        paginated
        pagination={{ pageIndex: 1, pageSize: 2 }}
      />,
      { width: 1300 },
    );

    await expectCancelled(root, cell(root, "c", "name"));
  });

  test("collapsing the row's group cancels the edit, focus going to a group row", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      {
        defaultGroupBy: [{ columnId: "level" }],
        calls: { change: { method: "collapseAllGroups", args: [] } },
      },
    );
    await typeAce(root, page);

    await clickButton(root, "change");

    await expectCancelled(
      root,
      root.locator("tbody tr[data-gridkit-group] > td:focus"),
    );
  });

  test("grouping that puts the row in a collapsed group cancels the edit", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      {
        defaultGroupExpansion: { mode: "allCollapsed", except: [] },
        calls: {
          change: { method: "setGroupBy", args: [[{ columnId: "level" }]] },
        },
      },
    );
    await typeAce(root, page);

    await clickButton(root, "change");

    await expectCancelled(
      root,
      root.locator("tbody tr[data-gridkit-group] > td:focus"),
    );
  });

  test("an edit refused as focus leaves for the pager is cancelled by the page change", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      TWO_A_PAGE,
    );
    await cell(root, "a", "name").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Backspace");

    const next = await boxOf(root.getByRole("button", { name: "Next" }));
    await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2);
    await page.mouse.down();
    await expect(root.locator(".gridkit-cell-editor")).toHaveClass(
      /is-invalid/,
    );
    await page.mouse.up();

    await expect(cell(root, "c", "name")).toHaveText("Charlie");
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    // Focus stays where the press took it, out of the cells.
    await expect(root.locator("td:focus")).toHaveCount(0);
    expect(await commitsOf(root)).toEqual([]);
  });

  test("a click on a sortable header commits the edit, then sorts", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { sortableColumns: true },
    );
    await typeAce(root, page);

    await root
      .getByRole("columnheader", { name: "Amount" })
      .locator(".gridkit-header-sort-toggle")
      .click();

    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
    await expect(cell(root, "a", "name")).toHaveText("Ace");
    expect(await rowIdsOf(root)).toEqual(["b", "a", "c"]);
  });

  test("hiding the column from the chooser commits the edit as focus moves there", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { toolbar: { items: ["column.choose"] } },
    );
    await typeAce(root, page);

    await root.getByRole("button", { name: "Choose columns" }).click();
    const chooser = page.getByRole("dialog", { name: "Columns" });
    await chooser.getByRole("option", { name: "Name", exact: true }).click();

    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
    await expect(
      root.getByRole("columnheader", { name: "Name", exact: true }),
    ).toHaveCount(0);
    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
  });
});

test.describe("new data during an edit", () => {
  test("the same rows again keep the edit, its text and focus", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await typeAce(root, page);

    await clickButton(root, "replace-rows");

    await expect(nameEditor(root)).toBeFocused();
    await expect(nameEditor(root)).toHaveValue("Ace");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
  });

  test("other fields of the row changing keep the edit and its text", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { rowChange: { amount: 99 } },
    );
    await typeAce(root, page);

    await clickButton(root, "change-row");

    await expect(cell(root, "a", "amount")).toHaveText("99");
    await expect(nameEditor(root)).toBeFocused();
    await expect(nameEditor(root)).toHaveValue("Ace");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
  });

  test("the edited value changing keeps the text typed, and the commit reports the new value as previous", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { rowChange: { name: "Zed" } },
    );
    await typeAce(root, page);

    await clickButton(root, "change-row");

    await expect(nameEditor(root)).toBeFocused();
    await expect(nameEditor(root)).toHaveValue("Ace");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([
      { ...ACE_OVER_ALPHA, previousValue: "Zed" },
    ]);
    await expect(cell(root, "a", "name")).toHaveText("Ace");
  });

  test("the edited value changing under an untouched editor shows the new value", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { rowChange: { name: "Zed" } },
    );
    await cell(root, "a", "name").click();
    await page.keyboard.press("F2");
    await expect(nameEditor(root)).toHaveValue("Alpha");

    await clickButton(root, "change-row");

    await expect(nameEditor(root)).toBeFocused();
    await expect(nameEditor(root)).toHaveValue("Zed");
    await page.keyboard.press("Enter");
    expect(await commitsOf(root)).toEqual([]);
    await expect(cell(root, "a", "name")).toHaveText("Zed");
  });

  test("the row gone cancels the edit, unreported, focus going to the row in its place", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await typeAce(root, page);

    await clickButton(root, "remove-row");

    await expect(row(root, "a")).toHaveCount(0);
    await expectCancelled(root, cell(root, "b", "name"));
  });
});

test.describe("after a commit", () => {
  test("an app writing the value at once shows it as the edit closes", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "a", columnId: "name" });
    await typeAce(root, page);

    await page.keyboard.press("Enter");

    await expect(cell(root, "a", "name")).toHaveText("Ace");
    await expect(cell(root, "a", "name")).toBeFocused();
    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
  });

  test("an app saving first shows the old value until it passes the new rows", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { commitHandling: "save" },
    );
    await typeAce(root, page);

    await page.keyboard.press("Enter");

    expect(await commitsOf(root)).toEqual([ACE_OVER_ALPHA]);
    await expect(cell(root, "a", "name")).toHaveText("Alpha");
    await expect(cell(root, "a", "name")).toBeFocused();
    await page.keyboard.press("F2");
    await expect(nameEditor(root)).toHaveValue("Alpha");
    await page.keyboard.press("Escape");

    await clickButton(root, "save-commits");

    await expect(cell(root, "a", "name")).toHaveText("Ace");
  });

  test("an app ignoring the commit keeps the old value, which the next commit reports as previous", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "a", columnId: "name" },
      { commitHandling: "ignore" },
    );
    await typeAce(root, page);
    await page.keyboard.press("Enter");
    await expect(cell(root, "a", "name")).toHaveText("Alpha");

    await page.keyboard.press("Enter");
    await expect(nameEditor(root)).toHaveValue("Alpha");
    await page.keyboard.type("Bee");
    await page.keyboard.press("Enter");

    expect(await commitsOf(root)).toEqual([
      ACE_OVER_ALPHA,
      { ...ACE_OVER_ALPHA, value: "Bee" },
    ]);
    await expect(cell(root, "a", "name")).toHaveText("Alpha");
  });
});

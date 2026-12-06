// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { compose } from "./support/forms/compose";
import { loggedEvents } from "./support/forms/loggedEvents";
import TagInputHarness from "./support/forms/TagInputHarness";
import { typeInto } from "./support/forms/typeInto";

function box(root: MountResult): Locator {
  return root.getByLabel("To", { exact: true });
}

function chips(root: MountResult): Locator {
  return root
    .getByRole("list", { name: "Entries" })
    .getByRole("listitem")
    .locator(".gridkit-forms-chip-label");
}

function submitted(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="to"]');
}

function messageText(root: MountResult): Locator {
  return root.locator(".gridkit-forms-message-text");
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

/** Copies `text` through the "Paste from" field, then pastes it into the box. */
async function paste(root: MountResult, page: Page, text: string) {
  const from = root.getByLabel("Paste from");
  await from.fill(text);
  await from.selectText();
  await page.keyboard.press("ControlOrMeta+c");
  await box(root).click();
  await page.keyboard.press("ControlOrMeta+v");
}

test.describe("TagInput", () => {
  test("Enter and a comma each end a tag, and the box empties", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness />);
    await typeInto(box(root), "alpha");
    await page.keyboard.press("Enter");
    await expect(chips(root)).toHaveText(["alpha"]);
    await expect(box(root)).toHaveValue("");

    await page.keyboard.type(" beta ,gamma");
    await expect(chips(root)).toHaveText(["alpha", "beta"]);
    await expect(box(root)).toHaveValue("gamma");
    // A plain text box: no list to open.
    await expect(box(root)).not.toHaveAttribute("role", "combobox");
    await expect(box(root)).not.toHaveAttribute("aria-expanded");
  });

  test("Enter on empty text commits; leaving keeps the text as a tag", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness />);
    await typeInto(box(root), "one");
    await page.keyboard.press("Enter");
    expect(
      (await loggedEvents(root)).some((event) => event.name === "onCommit"),
    ).toBe(false);
    await page.keyboard.press("Enter");
    const enterCommit = (await loggedEvents(root)).findLast(
      (event) => event.name === "onCommit",
    );
    expect(enterCommit).toMatchObject({ value: ["one"], trigger: "enter" });

    await page.keyboard.type("two");
    await page.keyboard.press("Tab");
    await expect(chips(root)).toHaveText(["one", "two"]);
    await expect(submitted(root)).toHaveCount(2);
    await expect(submitted(root).nth(1)).toHaveValue("two");
    const tabCommit = (await loggedEvents(root)).findLast(
      (event) => event.name === "onCommit",
    );
    expect(tabCommit).toMatchObject({ value: ["one", "two"], trigger: "tab" });
  });

  test("with addOnBlur off, leaving drops nothing into the tags", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness addOnBlur={false} />);
    await typeInto(box(root), "kept");
    await page.keyboard.press("Tab");
    await expect(chips(root)).toHaveCount(0);
    await expect(box(root)).toHaveValue("kept");
  });

  // One test, so no other test of this file writes the clipboard between
  // its copies and pastes.
  test("pasted addresses with separators make a tag each; other text is text", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness emails />);
    await paste(root, page, "plain words");
    await expect(box(root)).toHaveValue("plain words");
    await expect(chips(root)).toHaveCount(0);
    await box(root).fill("");
    await root.getByRole("button", { name: "Clear events" }).click();

    await paste(root, page, "a@x.com, b@y.com");
    await expect(chips(root)).toHaveText(["a@x.com", "b@y.com"]);
    await expect(box(root)).toHaveValue("");
    const changes = (await loggedEvents(root)).filter(
      (event) => event.name === "onChange",
    );
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      source: "paste",
      added: ["a@x.com", "b@y.com"],
      removed: [],
    });
  });

  test("Backspace on empty text and a chip's button each remove a tag", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TagInputHarness defaultValue={["red", "green", "blue"]} />,
    );
    await box(root).click();
    await page.keyboard.press("Backspace");
    await expect(chips(root)).toHaveText(["red", "green"]);

    await root.getByRole("button", { name: "Remove red" }).click();
    await expect(chips(root)).toHaveText(["green"]);
    await expect(box(root)).toBeFocused();

    // ← reaches the chips, and Delete removes the one focused.
    await page.keyboard.press("ArrowLeft");
    await expect(
      root.getByRole("button", { name: "Remove green" }),
    ).toBeFocused();
    await page.keyboard.press("Delete");
    await expect(chips(root)).toHaveCount(0);
    await expect(box(root)).toBeFocused();
  });

  test("adding and removing one tag fire one change each, with their details", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness defaultValue={["keep"]} />);
    await typeInto(box(root), "new");
    await page.keyboard.press("Enter");
    await root.getByRole("button", { name: "Remove new" }).click();

    const changes = (await loggedEvents(root))
      .filter((event) => event.name === "onChange")
      .map(({ value, previousValue, source, added, removed, pending }) => ({
        value,
        previousValue,
        source,
        added,
        removed,
        pending,
      }));
    expect(changes).toEqual([
      {
        value: ["keep", "new"],
        previousValue: ["keep"],
        source: "typing",
        added: ["new"],
        removed: [],
        pending: "",
      },
      {
        value: ["keep"],
        previousValue: ["keep", "new"],
        source: "remove",
        added: [],
        removed: ["new"],
        pending: "",
      },
    ]);
  });

  test("an invalid address is kept, marked and announced in the field's error", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness emails />);
    await typeInto(box(root), "ok@example.com,x@,");
    await expect(chips(root)).toHaveText(["ok@example.com", "x@"]);

    const invalid = root.locator(".gridkit-forms-chip.is-invalid");
    await expect(invalid).toHaveCount(1);
    await expect(invalid).toContainText("x@ (not valid)");
    const change = (await loggedEvents(root)).findLast(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ invalid: ["x@"] });

    await page.keyboard.press("Tab");
    await expect(box(root)).toHaveAttribute("aria-invalid", "true");
    await expect(messageText(root)).toHaveText("1 entry is not valid: x@");
  });

  test("with invalidTags refuse, an invalid address stays as text with its message", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness emails invalidTags="refuse" />);
    await typeInto(box(root), "x@");
    await page.keyboard.press("Enter");

    await expect(chips(root)).toHaveCount(0);
    await expect(box(root)).toHaveValue("x@");
    await expect(messageText(root)).toHaveText("Enter a valid email address");
    await expect(announcement(root)).toHaveText("Enter a valid email address");

    // Typing on clears the message.
    await page.keyboard.type("y.com");
    await expect(messageText(root)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(chips(root)).toHaveText(["x@y.com"]);
  });

  test("a duplicate is refused, announced, and its text stays", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness defaultValue={["dup"]} />);
    await typeInto(box(root), "dup");
    await page.keyboard.press("Enter");

    await expect(chips(root)).toHaveText(["dup"]);
    await expect(box(root)).toHaveValue("dup");
    await expect(announcement(root)).toHaveText("“dup” is already added");
  });

  test('a refused tag says why at once, even with showMessages="submit"', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TagInputHarness defaultValue={["dup"]} showMessages="submit" />,
    );
    await typeInto(box(root), "dup");
    await page.keyboard.press("Enter");

    await expect(box(root)).toHaveValue("dup");
    await expect(messageText(root)).toHaveText("“dup” is already added");
  });

  test("a comma typed through an input method is text, not a separator", async ({
    mount,
    page,
    browserName,
  }) => {
    const root = await mount(<TagInputHarness />);
    await box(root).click();
    await compose(page, browserName, box(root), ["a", "a,"], "a,b");
    await expect(box(root)).toHaveValue("a,b");
    await expect(chips(root)).toHaveCount(0);
  });

  test("a suggestion chosen is added and the list stays open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness suggestions />);
    await expect(box(root)).toHaveAttribute("role", "combobox");
    await typeInto(box(root), "be");
    await expect(page.getByRole("option")).toHaveText([
      "ben@example.com",
      "bea@example.com",
    ]);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(chips(root)).toHaveText(["ben@example.com"]);
    await expect(box(root)).toHaveValue("");
    await expect(page.getByRole("listbox", { name: "To" })).toBeVisible();
    await expect(
      page.getByRole("option", { name: "ben@example.com" }),
    ).toHaveAttribute("aria-checked", "true");

    // Typed text with no suggestion active is added as typed.
    await page.keyboard.type("zed@example.com");
    await page.keyboard.press("Enter");
    await expect(chips(root)).toHaveText([
      "ben@example.com",
      "zed@example.com",
    ]);
  });

  test("display mode joins the tags", async ({ mount }) => {
    const root = await mount(
      <TagInputHarness mode="display" defaultValue={["a", "b", "c"]} />,
    );
    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "a, b, and c",
    );
  });

  test("read-only shows the chips without remove buttons", async ({
    mount,
  }) => {
    const root = await mount(
      <TagInputHarness readOnly defaultValue={["a", "b"]} />,
    );
    await expect(chips(root)).toHaveText(["a", "b"]);
    await expect(root.locator(".gridkit-forms-chip-remove")).toHaveCount(0);
    await expect(box(root)).toHaveAttribute("readonly", "");
  });

  test("maxCount refuses a tag past it", async ({ mount, page }) => {
    const root = await mount(
      <TagInputHarness maxCount={1} defaultValue={["only"]} />,
    );
    await typeInto(box(root), "more");
    await page.keyboard.press("Enter");
    await expect(chips(root)).toHaveText(["only"]);
    await expect(box(root)).toHaveValue("more");
  });

  test("a form's reset puts back the default value", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TagInputHarness defaultValue={["alpha"]} />);
    await typeInto(box(root), "beta");
    await page.keyboard.press("Enter");
    await expect(chips(root)).toHaveText(["alpha", "beta"]);

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(chips(root)).toHaveText(["alpha"]);
    await expect(submitted(root)).toHaveValue("alpha");
  });
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import GroupHarness from "./support/forms/GroupHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

/** Empties the event log, for the action under test. */
async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/**
 * The events logged, as the list reads them, leaving out focus and blur:
 * WebKit, like Safari, does not focus a radio or checkbox it clicks, so a
 * click moves focus off the one focused before.
 */
async function changeEvents(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name !== "onFocus" && event.name !== "onBlur")
    .map((event) =>
      [event.name, event.source, event.trigger]
        .filter((part) => part !== undefined)
        .join(" "),
    );
}

const PICK = [
  "onBeforeChange toggle",
  "onChange toggle",
  "onValidate toggle",
  "onBeforeCommit toggle toggle",
  "onCommit toggle toggle",
];

test.describe("ChoiceGroup", () => {
  test("draws native radios in a radio group named by the field", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" defaultValue="banana" />,
    );

    const group = root.getByRole("radiogroup", { name: "Fruit" });
    await expect(group).toBeVisible();
    await expect(group.getByRole("radio")).toHaveCount(5);
    await expect(group.getByRole("radio", { name: "Banana" })).toBeChecked();
    await expect(group.getByRole("radio", { name: "Cherry" })).toBeDisabled();
  });

  test("draws native checkboxes in a group with multiple", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        multiple
        defaultValue={["apple", "date"]}
      />,
    );

    const group = root.getByRole("group", { name: "Fruit" });
    await expect(group.getByRole("checkbox")).toHaveCount(5);
    await expect(group.getByRole("checkbox", { name: "Apple" })).toBeChecked();
    await expect(group.getByRole("checkbox", { name: "Date" })).toBeChecked();
    await expect(
      group.getByRole("checkbox", { name: "Banana" }),
    ).not.toBeChecked();
  });

  test("a press chooses and commits at once, with the toggle as source", async ({
    mount,
  }) => {
    const root = await mount(<GroupHarness component="choice-group" />);
    await root.getByRole("radio", { name: "Apple" }).focus();
    await clearEvents(root);

    await root.getByRole("radio", { name: "Banana" }).click();

    await expect(root.getByRole("radio", { name: "Banana" })).toBeChecked();
    await expect(root.getByTestId("value")).toHaveText('"banana"');
    expect(await changeEvents(root)).toEqual(PICK);
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit?.native).toBe("click");
  });

  test("pressing the chosen radio again changes nothing", async ({ mount }) => {
    const root = await mount(
      <GroupHarness component="choice-group" defaultValue="apple" />,
    );
    await root.getByRole("radio", { name: "Apple" }).focus();
    await clearEvents(root);

    await root.getByRole("radio", { name: "Apple" }).click();

    expect(await changeEvents(root)).toEqual([]);
  });

  test("the arrow keys move and choose, skipping disabled radios and wrapping", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" defaultValue="banana" />,
    );
    await root.getByRole("radio", { name: "Banana" }).focus();

    await page.keyboard.press("ArrowDown");
    await expect(root.getByRole("radio", { name: "Date" })).toBeFocused();
    await expect(root.getByRole("radio", { name: "Date" })).toBeChecked();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(root.getByRole("radio", { name: "Apple" })).toBeChecked();

    await page.keyboard.press("ArrowUp");
    await expect(root.getByRole("radio", { name: "Elderberry" })).toBeChecked();
    await expect(root.getByTestId("value")).toHaveText('"elderberry"');
  });

  test("right to left, ← moves to the next radio", async ({ mount, page }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        orientation="horizontal"
        defaultValue="apple"
        dir="rtl"
      />,
    );
    await root.getByRole("radio", { name: "Apple" }).focus();

    await page.keyboard.press("ArrowLeft");
    await expect(root.getByRole("radio", { name: "Banana" })).toBeChecked();

    await page.keyboard.press("ArrowRight");
    await expect(root.getByRole("radio", { name: "Apple" })).toBeChecked();
  });

  test("Tab enters a radio group at the chosen radio and leaves it in one step", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" defaultValue="date" />,
    );
    await root.getByRole("textbox", { name: "Before" }).focus();

    await page.keyboard.press("Tab");
    await expect(root.getByRole("radio", { name: "Date" })).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(root.getByRole("textbox", { name: "Next" })).toBeFocused();
  });

  test("Space ticks a checkbox, the value in the order ticked", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" multiple />,
    );
    await root.getByRole("checkbox", { name: "Date" }).focus();
    await clearEvents(root);

    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Space");

    await expect(root.getByRole("checkbox", { name: "Apple" })).toBeChecked();
    await expect(root.getByTestId("value")).toHaveText('["date","apple"]');
    const commits = (await loggedEvents(root)).filter(
      (event) => event.name === "onCommit",
    );
    expect(commits.map((event) => event.native)).toEqual([
      "keydown",
      "keydown",
    ]);
  });

  test("leaving the group commits nothing more", async ({ mount, page }) => {
    const root = await mount(<GroupHarness component="choice-group" />);
    await root.getByRole("radio", { name: "Apple" }).click();
    await root.getByRole("radio", { name: "Apple" }).focus();
    await clearEvents(root);

    await page.keyboard.press("Tab");

    await expect(eventItems(root)).toHaveText(["onBlur"]);
  });

  test("read-only, a press and the arrows choose nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" readOnly defaultValue="apple" />,
    );
    await expect(root.getByRole("radiogroup")).toHaveAttribute(
      "aria-readonly",
      "true",
    );

    await root.getByRole("radio", { name: "Banana" }).click();
    await root.getByRole("radio", { name: "Apple" }).focus();
    await page.keyboard.press("ArrowDown");

    await expect(root.getByRole("radio", { name: "Apple" })).toBeChecked();
    await expect(root.getByTestId("value")).toHaveText('"none"');
  });

  test("a form submits the value under its name and resets to the default", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        multiple
        name="fruit"
        defaultValue={["apple"]}
      />,
    );
    await root.getByRole("checkbox", { name: "Banana" }).click();

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["fruit","apple"],["fruit","banana"]]',
    );

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(
      root.getByRole("checkbox", { name: "Banana" }),
    ).not.toBeChecked();
    await expect(root.getByRole("checkbox", { name: "Apple" })).toBeChecked();
  });

  test("the radios carry the name, so a form holds one entry and nothing more", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" name="fruit" />,
    );
    await expect(root.getByRole("radio", { name: "Apple" })).toHaveAttribute(
      "name",
      "fruit",
    );

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("[]");

    await root.getByRole("radio", { name: "Date" }).click();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["fruit","date"]]',
    );
  });

  test("a chosen option disabled on its own still submits", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        multiple
        name="fruit"
        defaultValue={["cherry", "apple"]}
      />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      '[["fruit","apple"],["fruit","cherry"]]',
    );
  });

  test("required with nothing chosen, the form refuses to submit", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="choice-group" required name="fruit" />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText("none");
    await expect(root.getByRole("radiogroup")).toHaveAttribute(
      "aria-required",
      "true",
    );
    const error = await root
      .getByRole("radio", { name: "Apple" })
      .evaluate((input) => (input as HTMLInputElement).validationMessage);
    expect(error).not.toBe("");

    // Firefox anchors its validation bubble at the horizontal centre of the
    // invalid radio, which the theme stretches across the row, so the bubble
    // sits over the middle of Banana's row: the point Playwright clicks. The
    // bubble is browser chrome, so Playwright's hit check can't see it and
    // the click lands on the bubble. Moving focus off Apple closes it.
    await root.getByRole("textbox", { name: "Before" }).focus();
    await root.getByRole("radio", { name: "Banana" }).click();
    await expect(root.getByRole("radio", { name: "Banana" })).toBeChecked();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      /\["fruit","banana"\]/,
    );
  });

  test("an error message marks the group invalid", async ({ mount }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        message={{ severity: "error", text: "Not in season" }}
      />,
    );

    await expect(root.getByRole("radiogroup")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(root.locator(".gridkit-forms-choice-group")).toHaveClass(
      /is-error/,
    );
  });

  test("a card's description describes its radio", async ({ mount }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        options="described"
        appearance="card"
      />,
    );

    await expect(root.locator(".gridkit-forms-choice-group")).toHaveClass(
      /is-card/,
    );
    await expect(
      root.getByRole("radio", { name: "Apple" }),
    ).toHaveAccessibleDescription("Apple from the orchard");
  });

  test("display mode draws the label as text, with nothing to operate", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="choice-group"
        mode="display"
        defaultValue="banana"
      />,
    );

    await expect(root.locator(".gridkit-forms-choice-group")).toContainText(
      "Banana",
    );
    await expect(
      root
        .locator(".gridkit-forms-choice-group")
        .locator("input:not([type=hidden]), button"),
    ).toHaveCount(0);
  });
});

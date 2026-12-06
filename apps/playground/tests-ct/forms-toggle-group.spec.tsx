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

const PICK = [
  "onBeforeChange toggle",
  "onChange toggle",
  "onValidate toggle",
  "onBeforeCommit toggle toggle",
  "onCommit toggle toggle",
];

test.describe("ToggleGroup", () => {
  test("holding one value and not required, its buttons press on and off", async ({
    mount,
  }) => {
    const root = await mount(<GroupHarness component="toggle-group" />);
    const group = root.getByRole("group", { name: "Fruit" });
    const apple = group.getByRole("button", { name: "Apple" });
    await expect(apple).toHaveAttribute("aria-pressed", "false");

    await apple.click();
    await expect(apple).toHaveAttribute("aria-pressed", "true");
    await expect(root.getByTestId("value")).toHaveText('"apple"');

    await group.getByRole("button", { name: "Banana" }).click();
    await expect(apple).toHaveAttribute("aria-pressed", "false");
    await expect(root.getByTestId("value")).toHaveText('"banana"');

    await group.getByRole("button", { name: "Banana" }).click();
    await expect(root.getByTestId("value")).toHaveText("null");
  });

  test("a press commits at once, with the toggle as source", async ({
    mount,
  }) => {
    const root = await mount(<GroupHarness component="toggle-group" />);
    await root.getByRole("button", { name: "Apple" }).focus();
    await clearEvents(root);

    await root.getByRole("button", { name: "Banana" }).click();

    await expect(eventItems(root)).toHaveText(PICK);
    expect((await loggedEvents(root)).at(-1)?.native).toBe("click");
  });

  test("required with one value, it is a radio group whose chosen button stays pressed", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="toggle-group" required defaultValue="apple" />,
    );
    const group = root.getByRole("radiogroup", { name: "Fruit" });
    const apple = group.getByRole("radio", { name: "Apple" });
    await expect(apple).toHaveAttribute("aria-checked", "true");
    await expect(group).toHaveAttribute("aria-required", "true");

    await apple.focus();
    await clearEvents(root);
    await apple.click();

    await expect(apple).toHaveAttribute("aria-checked", "true");
    await expect(eventItems(root)).toHaveCount(0);
  });

  test("in a radio group the arrows move and choose, skipping disabled buttons", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="toggle-group" required defaultValue="banana" />,
    );
    await root.getByRole("radio", { name: "Banana" }).focus();
    await clearEvents(root);

    await page.keyboard.press("ArrowRight");

    const date = root.getByRole("radio", { name: "Date" });
    await expect(date).toBeFocused();
    await expect(date).toHaveAttribute("aria-checked", "true");
    await expect(eventItems(root)).toHaveText(PICK);
    expect((await loggedEvents(root)).at(-1)?.native).toBe("keydown");

    await page.keyboard.press("End");
    await page.keyboard.press("ArrowRight");
    await expect(root.getByRole("radio", { name: "Apple" })).toBeFocused();
    await expect(root.getByTestId("value")).toHaveText('"apple"');
  });

  test("right to left, ← moves to the next button", async ({ mount, page }) => {
    const root = await mount(
      <GroupHarness
        component="toggle-group"
        required
        defaultValue="apple"
        dir="rtl"
      />,
    );
    await root.getByRole("radio", { name: "Apple" }).focus();

    await page.keyboard.press("ArrowLeft");

    await expect(root.getByRole("radio", { name: "Banana" })).toBeFocused();
    await expect(root.getByTestId("value")).toHaveText('"banana"');
  });

  test("Tab enters at the pressed button and leaves in one step", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness component="toggle-group" required defaultValue="date" />,
    );
    await root.getByRole("textbox", { name: "Before" }).focus();

    await page.keyboard.press("Tab");
    await expect(root.getByRole("radio", { name: "Date" })).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(root.getByRole("textbox", { name: "Next" })).toBeFocused();
  });

  test("with multiple, the arrows only move and Space presses", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness
        component="toggle-group"
        multiple
        orientation="vertical"
        defaultValue={["apple"]}
      />,
    );
    await root.getByRole("button", { name: "Apple" }).focus();

    await page.keyboard.press("ArrowDown");
    const banana = root.getByRole("button", { name: "Banana" });
    await expect(banana).toBeFocused();
    await expect(banana).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Space");
    await expect(banana).toHaveAttribute("aria-pressed", "true");
    await expect(root.getByTestId("value")).toHaveText('["apple","banana"]');

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(root.getByTestId("value")).toHaveText('["banana"]');
  });

  test("leaving the group commits nothing more", async ({ mount, page }) => {
    const root = await mount(<GroupHarness component="toggle-group" />);
    await root.getByRole("button", { name: "Apple" }).click();
    await root.getByRole("button", { name: "Apple" }).focus();
    await clearEvents(root);

    await page.keyboard.press("Tab");

    await expect(eventItems(root)).toHaveText(["onBlur"]);
  });

  for (const appearance of ["toggle", "segmented"] as const) {
    test(`a ${appearance} button keeps its width as it is pressed`, async ({
      mount,
    }) => {
      const root = await mount(
        <GroupHarness component="toggle-group" appearance={appearance} />,
      );
      const elderberry = root.getByRole("button", { name: "Elderberry" });
      const width = async (): Promise<number> =>
        Math.round(((await elderberry.boundingBox())?.width ?? 0) * 10) / 10;
      const before = await width();

      await elderberry.click();

      await expect(elderberry).toHaveAttribute("aria-pressed", "true");
      expect(await width()).toBe(before);
    });
  }

  test("an icon-only button is named by its label", async ({ mount }) => {
    const root = await mount(
      <GroupHarness component="toggle-group" appearance="segmented" iconOnly />,
    );

    const apple = root.getByRole("button", { name: "Apple" });
    await expect(apple).toHaveClass(/is-icon-only/);
    await expect(apple).not.toContainText("Apple");
    await expect(root.locator(".gridkit-forms-toggle-group")).toHaveClass(
      /is-segmented/,
    );
  });

  test("read-only, a press and the arrows choose nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <GroupHarness
        component="toggle-group"
        required
        readOnly
        defaultValue="apple"
      />,
    );

    await root.getByRole("radio", { name: "Banana" }).click();
    await root.getByRole("radio", { name: "Apple" }).focus();
    await page.keyboard.press("ArrowRight");

    await expect(root.getByRole("radio", { name: "Apple" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(root.getByTestId("value")).toHaveText('"none"');
  });

  test("required with nothing pressed, the form refuses to submit", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness component="toggle-group" required name="fruit" />,
    );

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("none");

    await root.getByRole("radio", { name: "Banana" }).click();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["fruit","banana"]]',
    );
  });

  test("display mode draws the label as text, with nothing to operate", async ({
    mount,
  }) => {
    const root = await mount(
      <GroupHarness
        component="toggle-group"
        mode="display"
        defaultValue="banana"
      />,
    );

    const group = root.locator(".gridkit-forms-toggle-group");
    await expect(group).toContainText("Banana");
    await expect(group.locator("input:not([type=hidden]), button")).toHaveCount(
      0,
    );
  });

  test("a form's reset puts back the default value", async ({ mount }) => {
    const root = await mount(
      <GroupHarness
        component="toggle-group"
        name="fruit"
        defaultValue="apple"
      />,
    );
    await root.getByRole("button", { name: "Banana" }).click();
    await expect(root.getByRole("button", { name: "Banana" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(root.getByRole("button", { name: "Banana" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(root.getByRole("button", { name: "Apple" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

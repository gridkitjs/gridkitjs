// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expect, test } from "./support/coverage";
import { waitForFocusReveal } from "./support/focusReveal";
import ListboxHarness from "./support/forms/ListboxHarness";

const HARNESS_SCOPE = ['[data-testid="harness"]'];

/** Longer than the type-ahead's pause, so the next key starts a new word. */
const TYPEAHEAD_PAUSE = 600;

function option(root: MountResult, name: string): Locator {
  return root.getByRole("option", { name, exact: true });
}

function picker(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Fruit picker" });
}

function search(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Fruit search" });
}

function chosen(root: MountResult): Locator {
  return root.getByTestId("chosen");
}

function calls(root: MountResult): Locator {
  return root.getByRole("list", { name: "Calls" }).getByRole("listitem");
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

async function clearCalls(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear calls" }).click();
}

/** The `id` of the option named `name`, which `aria-activedescendant` points at. */
async function idOf(root: MountResult, name: string): Promise<string> {
  return (await option(root, name).getAttribute("id")) ?? "";
}

/** Tabs from "Before" into the visible list, and waits for it to settle. */
async function tabIntoList(root: MountResult, page: Page): Promise<void> {
  await root.getByRole("textbox", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await waitForFocusReveal(page);
}

test.describe("visible list", () => {
  test("is one tab stop, on the first option it can land on", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" />);
    await expect(root.getByRole("listbox")).toHaveAttribute("tabindex", "-1");

    await tabIntoList(root, page);
    await expect(option(root, "Apricot")).toBeFocused();
    await expect(root.locator('[role="option"][tabindex="0"]')).toHaveCount(1);

    await page.keyboard.press("Tab");
    await expect(root.getByRole("button", { name: "After" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(option(root, "Apricot")).toBeFocused();
  });

  test("the arrows skip headers and disabled options and stop at the ends", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" />);
    await tabIntoList(root, page);

    await page.keyboard.press("ArrowUp");
    await expect(option(root, "Apricot")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Cherry")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Plum")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Blackberry")).toBeFocused();
    await page.keyboard.press("End");
    await expect(option(root, "Strawberry")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(option(root, "Strawberry")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(option(root, "Apricot")).toBeFocused();
    await expect(option(root, "Apricot")).toHaveAttribute("tabindex", "0");
  });

  test('with disabledOptions "focus" a disabled option is reached but never chosen', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <ListboxHarness mode="visible" disabledOptions="focus" />,
    );
    await tabIntoList(root, page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");

    const peach = option(root, "Peach");
    await expect(peach).toBeFocused();
    await expect(peach).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Space");
    await peach.click({ force: true });
    await expect(chosen(root)).toHaveText("");
  });

  test("Space chooses with one value, and Enter is left for the form", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" />);
    await tabIntoList(root, page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");

    await expect(chosen(root)).toHaveText("Cherry");
    await expect(option(root, "Cherry")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(root.getByTestId("submitted")).toHaveText("1");
  });

  test("a click chooses and focuses", async ({ mount }) => {
    const root = await mount(<ListboxHarness mode="visible" />);
    await option(root, "Blueberry").click();

    await expect(option(root, "Blueberry")).toBeFocused();
    await expect(chosen(root)).toHaveText("Blueberry");
    await expect(calls(root)).toContainText(["active Blueberry pointer"]);
  });

  test("with selectionFollowsFocus a move chooses", async ({ mount, page }) => {
    const root = await mount(
      <ListboxHarness mode="visible" selectionFollowsFocus />,
    );
    await tabIntoList(root, page);
    await page.keyboard.press("ArrowDown");

    await expect(chosen(root)).toHaveText("Cherry");
    await page.keyboard.press("End");
    await expect(chosen(root)).toHaveText("Strawberry");
  });

  test("type-ahead finds an option by its label, word by word", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" />);
    await tabIntoList(root, page);

    await page.keyboard.type("b");
    await expect(option(root, "Blackberry")).toBeFocused();
    await page.keyboard.type("lu");
    await expect(option(root, "Blueberry")).toBeFocused();

    await page.waitForTimeout(TYPEAHEAD_PAUSE);
    await page.keyboard.type("c");
    await expect(option(root, "Cranberry")).toBeFocused();
    await page.keyboard.type("c");
    await expect(option(root, "Cherry")).toBeFocused();

    // Peach is disabled, so "p" passes it.
    await page.waitForTimeout(TYPEAHEAD_PAUSE);
    await page.keyboard.type("p");
    await expect(option(root, "Plum")).toBeFocused();
  });

  test("with several values Space toggles, Shift ranges and Ctrl+A chooses all", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" multiple />);
    await expect(root.getByRole("listbox")).toHaveAttribute(
      "aria-multiselectable",
      "true",
    );
    await tabIntoList(root, page);

    await page.keyboard.press("Space");
    await expect(option(root, "Apricot")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.keyboard.press("Space");
    await expect(chosen(root)).toHaveText("");

    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(chosen(root)).toHaveText("Apricot, Cherry");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(chosen(root)).toHaveText("Apricot, Cherry, Plum");
    await expect(calls(root)).toContainText(["choose Plum range from Apricot"]);

    await page.keyboard.press("ControlOrMeta+a");
    await expect(root.locator('[aria-checked="true"]')).toHaveCount(8);
    await expect(announcement(root)).toHaveText("8 selected");
    await page.keyboard.press("ControlOrMeta+a");
    await expect(chosen(root)).toHaveText("");
    await expect(announcement(root)).toHaveText("0 selected");
  });

  test("with several values Shift+Space ranges from the last option chosen alone", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" multiple />);
    await option(root, "Apricot").click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+Space");

    await expect(chosen(root)).toHaveText("Apricot, Cherry, Plum");
  });

  test("with several values a click toggles, Ctrl+click toggles and Shift+click ranges", async ({
    mount,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" multiple />);
    await option(root, "Cherry").click();
    await option(root, "Blackberry").click({ modifiers: ["Shift"] });
    await expect(chosen(root)).toHaveText("Cherry, Plum, Blackberry");

    await option(root, "Plum").click({ modifiers: ["ControlOrMeta"] });
    await expect(chosen(root)).toHaveText("Cherry, Blackberry");
    await option(root, "Cherry").click();
    await expect(chosen(root)).toHaveText("Blackberry");
  });

  test("has no axe violations", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="visible" multiple />);
    await tabIntoList(root, page);
    await page.keyboard.press("Space");
    await expectNoAxeViolations(page, HARNESS_SCOPE);
  });
});

test.describe("popup list", () => {
  test("opens on ArrowDown with focus kept in the combobox, and Enter chooses", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    const control = picker(root);
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await expect(control).not.toHaveAttribute("aria-controls", /./);

    await control.focus();
    await page.keyboard.press("ArrowDown");
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute("aria-expanded", "true");
    await expect(control).toHaveAttribute("aria-controls", "harness-list");
    await expect(control).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Apricot"),
    );

    await page.keyboard.press("ArrowDown");
    await expect(control).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Cherry"),
    );
    await expect(option(root, "Cherry")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");

    await expect(control).toHaveAttribute("aria-expanded", "false");
    await expect(control).not.toHaveAttribute("aria-activedescendant", /./);
    await expect(control).toHaveText("Cherry");
    await expect(calls(root)).toContainText([
      "open keyboard",
      "choose Cherry one",
      "onCommit picker",
      "close picker",
    ]);

    await page.keyboard.press("ArrowDown");
    await expect(control).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Cherry"),
    );
  });

  for (const key of ["Enter", "Space", "F4", "Alt+ArrowDown", "Home", "End"]) {
    test(`a select-only combobox opens on ${key}, and Escape closes it`, async ({
      mount,
      page,
    }) => {
      const root = await mount(<ListboxHarness mode="popup" />);
      await picker(root).focus();
      await page.keyboard.press(key);
      await expect(picker(root)).toHaveAttribute("aria-expanded", "true");

      await page.keyboard.press("Escape");
      await expect(picker(root)).toHaveAttribute("aria-expanded", "false");
      await expect(calls(root)).toContainText([
        "open keyboard",
        "close escape",
      ]);
    });
  }

  test("ArrowUp opens on the last option", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.press("ArrowUp");

    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Strawberry"),
    );
  });

  test("F4 and Alt+ArrowUp close it", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.press("F4");
    await page.keyboard.press("F4");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Alt+ArrowUp");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "false");
    await expect(calls(root)).toContainText(["close button", "close button"]);
  });

  test("with openOnF4 false, F4 is left to the control, open or closed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" openOnF4={false} />);
    await picker(root).evaluate((control) => {
      control.addEventListener("keydown", (event) => {
        if (event instanceof KeyboardEvent && event.key === "F4") {
          control.dataset.f4 = String(event.defaultPrevented);
        }
      });
    });
    await picker(root).focus();
    await page.keyboard.press("F4");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "false");
    await expect(picker(root)).toHaveAttribute("data-f4", "false");

    await page.keyboard.press("ArrowDown");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await picker(root).evaluate((control) => {
      delete control.dataset.f4;
    });
    await page.keyboard.press("F4");
    await expect(picker(root)).toHaveAttribute("data-f4", "false");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await expect(calls(root)).toContainText(["open keyboard"]);
    await expect(calls(root).filter({ hasText: "close" })).toHaveCount(0);
  });

  test("a press on a select-only combobox opens it, and another closes it", async ({
    mount,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).click();
    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await picker(root).click();
    await expect(picker(root)).toHaveAttribute("aria-expanded", "false");
    await expect(calls(root)).toContainText(["open button", "close button"]);
  });

  test("typing on a closed select-only combobox opens it on the option it finds", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.type("p");

    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Plum"),
    );
    await expect(calls(root)).toContainText(["open typing"]);
  });

  test("Tab chooses the active option with tabChooses, and leaves", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" tabChooses />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await clearCalls(root);
    await page.keyboard.press("Tab");

    await expect(root.getByRole("button", { name: "After" })).toBeFocused();
    await expect(chosen(root)).toHaveText("Cherry");
    await expect(calls(root)).toHaveText([
      "choose Cherry one",
      "onCommit picker",
      "close picker",
      "onCommit tab",
      "onBlur",
    ]);
  });

  test("Tab without tabChooses closes and leaves without choosing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await clearCalls(root);
    await page.keyboard.press("Tab");

    await expect(root.getByRole("button", { name: "After" })).toBeFocused();
    await expect(chosen(root)).toHaveText("");
    await expect(calls(root)).toContainText(["close blur", "onBlur"]);
  });

  test("the mouse over an option makes it active, and a click chooses with focus kept", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await option(root, "Blueberry").hover();

    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Blueberry"),
    );
    await expect(calls(root)).toContainText(["active Blueberry pointer"]);
    await option(root, "Blueberry").click();
    await expect(picker(root)).toBeFocused();
    await expect(chosen(root)).toHaveText("Blueberry");
  });

  test("with several values Enter toggles and keeps it open, Shift ranges and Ctrl+A chooses all", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" multiple />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await expect(option(root, "Apricot")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(announcement(root)).toHaveText("1 selected");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(chosen(root)).toHaveText("Apricot, Cherry");
    await page.keyboard.press("ControlOrMeta+a");
    await expect(announcement(root)).toHaveText("8 selected");
  });

  test("a search box opens as it is typed in, on its first match, and announces the count once typing settles", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" editable />);
    await search(root).focus();
    await page.keyboard.type("berry");

    await expect(search(root)).toHaveAttribute("aria-expanded", "true");
    await expect(root.getByRole("option")).toHaveCount(5);
    await expect(search(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Blackberry"),
    );
    await expect(announcement(root)).toHaveText("5 results");
    await expect(calls(root).filter({ hasText: "open" })).toHaveText([
      "open typing",
    ]);

    await page.keyboard.type("zz");
    await expect(root.getByRole("option")).toHaveCount(0);
    await expect(announcement(root)).toHaveText("No matches for “berryzz”");
  });

  test("a search box keeps Home, End and Space, which clear the active option or type", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" editable />);
    await search(root).focus();
    await page.keyboard.type("an");
    const cranberry = await idOf(root, "Cranberry");
    await expect(search(root)).toHaveAttribute(
      "aria-activedescendant",
      cranberry,
    );

    await page.keyboard.press("Home");
    await expect(search(root)).not.toHaveAttribute(
      "aria-activedescendant",
      /./,
    );
    await page.keyboard.press("ArrowDown");
    await expect(search(root)).toHaveAttribute(
      "aria-activedescendant",
      cranberry,
    );
    await page.keyboard.press("End");
    await expect(search(root)).not.toHaveAttribute(
      "aria-activedescendant",
      /./,
    );
    await page.keyboard.press("Space");
    await expect(search(root)).toHaveValue("an ");
  });

  test("Enter in a search box chooses the active match", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" editable />);
    await search(root).focus();
    await page.keyboard.type("cher");
    await page.keyboard.press("Enter");

    await expect(chosen(root)).toHaveText("Cherry");
    await expect(search(root)).toHaveAttribute("aria-expanded", "false");
  });

  test("Escape closes a search box's list", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="popup" editable />);
    await search(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(search(root)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");

    await expect(search(root)).toHaveAttribute("aria-expanded", "false");
    await expect(calls(root)).toContainText(["close escape"]);
  });

  test("Backspace on an empty search box and the key toward the chips go to the chips", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" editable />);
    await search(root).focus();
    await page.keyboard.press("Backspace");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("a");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");

    await expect(calls(root).filter({ hasText: "chip" })).toHaveText([
      "chip remove-last",
      "chip previous",
      "chip previous",
    ]);
  });

  test("right to left, the key toward the chips is ArrowRight", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" dir="rtl" />);
    await picker(root).focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");

    await expect(calls(root).filter({ hasText: "chip" })).toHaveText([
      "chip previous",
    ]);
  });

  test("a read-only combobox never opens", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="popup" readOnly />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.type("c");
    await picker(root).click();

    await expect(picker(root)).toHaveAttribute("aria-expanded", "false");
    await expect(calls(root).filter({ hasText: "open" })).toHaveCount(0);
  });

  test("a select-only combobox starts, commits on Tab and ends its field's edit", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" />);
    await picker(root).focus();
    await page.keyboard.press("Tab");

    await expect(calls(root)).toHaveText(["onFocus", "onCommit tab", "onBlur"]);
  });

  test("has no axe violations while open", async ({ mount, page }) => {
    const root = await mount(<ListboxHarness mode="popup" multiple />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(picker(root)).toHaveAttribute("aria-expanded", "true");
    await expectNoAxeViolations(page, HARNESS_SCOPE);
  });
});

test.describe("100,000 options", () => {
  const SIZE = 100_000;

  test("End and PageUp in a popup keep the active option mounted", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" size={SIZE} />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");

    await expect(option(root, "Option 100000")).toBeVisible();
    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Option 100000"),
    );
    await expect(option(root, "Option 100000")).toHaveAttribute(
      "aria-posinset",
      String(SIZE),
    );
    await expect(root.getByTestId("near-end")).toHaveText("1");

    await page.keyboard.press("PageUp");
    await expect(option(root, "Option 99992")).toBeVisible();
    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Option 99992"),
    );
    expect(await root.getByRole("option").count()).toBeLessThan(40);
  });

  test("End and PageUp in a visible list move focus through the window", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="visible" size={SIZE} />);
    await tabIntoList(root, page);
    await expect(option(root, "Option 1")).toBeFocused();

    await page.keyboard.press("End");
    await expect(option(root, "Option 100000")).toBeFocused();
    await page.keyboard.press("PageUp");
    await expect(option(root, "Option 99992")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(option(root, "Option 1")).toBeFocused();
  });

  test("scrolled out of the window, the active option leaves aria-activedescendant, and the next arrow scrolls back to it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<ListboxHarness mode="popup" size={SIZE} />);
    await picker(root).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    const second = await idOf(root, "Option 2");
    await expect(picker(root)).toHaveAttribute("aria-activedescendant", second);

    await root.getByRole("listbox").evaluate((list) => {
      list.scrollTop = 50_000;
    });
    await expect(option(root, "Option 2")).toHaveCount(0);
    await expect(picker(root)).not.toHaveAttribute(
      "aria-activedescendant",
      /./,
    );

    await page.keyboard.press("ArrowDown");
    await expect(picker(root)).toHaveAttribute("aria-activedescendant", second);
    await page.keyboard.press("ArrowDown");
    await expect(picker(root)).toHaveAttribute(
      "aria-activedescendant",
      await idOf(root, "Option 3"),
    );
  });
});

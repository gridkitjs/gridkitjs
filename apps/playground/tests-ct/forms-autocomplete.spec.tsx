// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import AutocompleteHarness from "./support/forms/AutocompleteHarness";
import { compose } from "./support/forms/compose";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "City" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "City" });
}

function option(page: Page, name: string): Locator {
  return page.getByRole("option", { name, exact: true });
}

function submittedValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="city"]');
}

async function selection(input: Locator): Promise<[number, number]> {
  return input.evaluate((element) => {
    const box = element as HTMLInputElement;
    return [box.selectionStart ?? -1, box.selectionEnd ?? -1];
  });
}

test.describe("Autocomplete", () => {
  test("typing suggests the options that match, and the text stays as typed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "par");

    await expect(listbox(page)).toBeVisible();
    await expect(page.getByRole("option")).toHaveText(["Paris", "Parma"]);
    await expect(control(root)).toHaveAttribute("aria-autocomplete", "list");
    await expect(control(root)).not.toHaveAttribute("aria-activedescendant");

    await page.keyboard.press("Tab");
    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("par");
    await expect(submittedValue(root)).toHaveValue("par");
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ value: "par", option: null, query: "par" });
  });

  test("choosing a suggestion with the keys writes its label and closes the list", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "lo");
    await expect(page.getByRole("option")).toHaveText(["London"]);

    await page.keyboard.press("ArrowDown");
    await expect(option(page, "London")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("London");
    await expect(control(root)).toBeFocused();
    await expect(submittedValue(root)).toHaveValue("London");
    const events = await loggedEvents(root);
    const change = events.findLast((event) => event.name === "onChange");
    expect(change).toMatchObject({
      value: "London",
      source: "picker",
      option: { value: "london" },
    });
    expect(
      events.filter((event) => event.name === "onCommit").at(-1),
    ).toMatchObject({ value: "London", trigger: "picker" });
  });

  test("choosing a suggestion with the pointer writes its label", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "pr");
    await option(page, "Prague").click();

    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("Prague");
    await expect(control(root)).toBeFocused();
  });

  test("text that names an option in full commits as its label", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "zurich");
    await page.keyboard.press("Tab");

    await expect(control(root)).toHaveValue("Zürich");
    const commit = (await loggedEvents(root)).findLast(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({
      value: "Zürich",
      option: { value: "zürich" },
    });
  });

  test("Tab leaves without choosing the active suggestion", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "ber");
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Berlin")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("After")).toBeFocused();
    await expect(submittedValue(root)).toHaveValue("ber");
  });

  test("Enter with no suggestion active commits the text and closes the list", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "Lond");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toBeHidden();
    await expect(submittedValue(root)).toHaveValue("Lond");
    await expect(control(root)).toBeFocused();
  });

  test("Escape closes the list and keeps the text; a second Escape reverts it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness defaultValue="Madrid" />);
    await control(root).click();
    await control(root).press("End");
    await control(root).press("Backspace");
    await expect(listbox(page)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("Madri");

    await page.keyboard.press("Escape");
    await expect(control(root)).toHaveValue("Madrid");
  });

  test("a disabled suggestion is skipped by the keys and cannot be chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness disabledLyon />);
    await typeInto(control(root), "l");
    await expect(option(page, "Lyon")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("ArrowUp");
    await expect(option(page, "London")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await option(page, "Lyon").click({ force: true });
    await expect(control(root)).toHaveValue("l");
  });

  test("the query reaches onQueryChange as it is typed and as a pick sets it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "ly");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    const queries = (await loggedEvents(root))
      .filter((event) => event.name === "onQueryChange")
      .map((event) => [event.value, event.source]);
    expect(queries).toEqual([
      ["l", "typing"],
      ["ly", "typing"],
      ["Lyon", "picker"],
    ]);
  });

  test("a source is asked for the typed text, and its answer is suggested", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <AutocompleteHarness source={{ delay: 100, debounce: 50 }} />,
    );
    await typeInto(control(root), "ma");

    await expect(page.getByRole("option")).toHaveText(["Madrid", "Parma"]);
    await expect(
      root.getByTestId("requests").getByRole("listitem").last(),
    ).toHaveText('answer "ma" 0');
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(control(root)).toHaveValue("Madrid");
  });

  test.describe("with inline completion", () => {
    test("typing writes the rest of the first match after it, selected", async ({
      mount,
      page,
    }) => {
      const root = await mount(<AutocompleteHarness inlineComplete />);
      await typeInto(control(root), "Pa");

      await expect(control(root)).toHaveValue("Paris");
      expect(await selection(control(root))).toEqual([2, 5]);
      await expect(control(root)).toHaveAttribute("aria-autocomplete", "both");
      await expect(option(page, "Paris")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      // The list still filters by what was typed.
      await expect(page.getByRole("option")).toHaveText(["Paris", "Parma"]);

      // Typing on replaces the completion, which follows the new text.
      await page.keyboard.type("rm");
      await expect(control(root)).toHaveValue("Parma");
      expect(await selection(control(root))).toEqual([4, 5]);

      await page.keyboard.press("Enter");
      await expect(listbox(page)).toBeHidden();
      await expect(submittedValue(root)).toHaveValue("Parma");
    });

    test("Backspace removes the completion and writes no other", async ({
      mount,
      page,
    }) => {
      const root = await mount(<AutocompleteHarness inlineComplete />);
      await typeInto(control(root), "Ber");
      await expect(control(root)).toHaveValue("Berlin");

      await page.keyboard.press("Backspace");
      await expect(control(root)).toHaveValue("Ber");
      await expect(page.getByRole("option")).toHaveText(["Berlin"]);
      await expect(control(root)).not.toHaveAttribute("aria-activedescendant");

      await page.keyboard.press("Backspace");
      await expect(control(root)).toHaveValue("Be");
      await page.keyboard.press("Tab");
      await expect(submittedValue(root)).toHaveValue("Be");
    });

    test("text composed through an input method is not completed", async ({
      mount,
      page,
      browserName,
    }) => {
      const root = await mount(<AutocompleteHarness inlineComplete />);
      await control(root).click();
      await compose(page, browserName, control(root), ["p", "pa"], "pa");

      await expect(control(root)).toHaveValue("pa");
      await expect(page.getByRole("option")).toHaveText(["Paris", "Parma"]);
      expect(await selection(control(root))).toEqual([2, 2]);
    });
  });

  test("Enter that an input method is using chooses nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness />);
    await typeInto(control(root), "lis");
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Lisbon")).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await control(root).evaluate((element) => {
      element.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await expect(listbox(page)).toBeVisible();
    await expect(control(root)).toHaveValue("lis");
    expect(
      (await loggedEvents(root)).some((event) => event.name === "onCommit"),
    ).toBe(false);
  });

  test("the clear button empties the field", async ({ mount }) => {
    const root = await mount(
      <AutocompleteHarness clearable defaultValue="Paris" />,
    );
    await root.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(control(root)).toHaveValue("");
    await expect(submittedValue(root)).toHaveValue("");
  });

  test("display mode shows the text", async ({ mount }) => {
    const root = await mount(
      <AutocompleteHarness mode="display" defaultValue="Lisbon" />,
    );
    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "Lisbon",
    );
    await expect(control(root)).toHaveCount(0);
  });

  test("a required autocomplete left empty shows its error", async ({
    mount,
    page,
  }) => {
    const root = await mount(<AutocompleteHarness required />);
    await control(root).click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
  });
});

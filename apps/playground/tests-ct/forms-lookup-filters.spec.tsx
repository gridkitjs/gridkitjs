// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupFiltersHarness from "./support/forms/LookupFiltersHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

function country(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Country" });
}

function city(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "City" });
}

function hiddenCity(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="city"]');
}

function submitted(root: MountResult): Locator {
  return root.getByTestId("submitted");
}

function filteredOut(root: MountResult, code: string): Locator {
  return root
    .locator(".gridkit-forms-message-text")
    .filter({ hasText: `“${code}” is not available with the current choices` });
}

/** The source's and the picker's requests, each with the country it was asked under. */
async function requestLines(root: MountResult): Promise<string[]> {
  const lines = await root
    .getByTestId("requests")
    .getByRole("listitem")
    .allTextContents();
  return lines.filter((line) => /^(search|matchCode|resolve|load) /.test(line));
}

/** Replaces the text of `control` with `text` and presses `key`. */
async function retype(
  page: Page,
  control: Locator,
  text: string,
  key = "Enter",
): Promise<void> {
  await control.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(text);
  await page.keyboard.press(key);
}

async function submit(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Submit" }).click();
}

test.describe("Lookup, filtered by another field", () => {
  test("changing the country flags the city, which blocks submit until a city in the new country is chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupFiltersHarness />);
    await expect(city(root)).toHaveValue("SKP");

    await retype(page, country(root), "RS");
    await expect.poll(() => requestLines(root)).toEqual(["resolve 1 RS"]);
    await expect(hiddenCity(root)).toHaveValue("1");
    await expect(city(root)).toHaveValue("SKP");

    await submit(root);
    await expect(city(root)).toBeFocused();
    await expect(filteredOut(root, "SKP")).toBeVisible();
    await expect(city(root)).toHaveAttribute("aria-invalid", "true");
    await expect(submitted(root)).toHaveText("");

    await retype(page, city(root), "BEG");
    await expect(hiddenCity(root)).toHaveValue("5");
    await expect(filteredOut(root, "SKP")).toHaveCount(0);
    await submit(root);
    await expect(submitted(root)).toHaveText('[["country","RS"],["city","5"]]');
  });

  test("filters that admit the value again drop the flag", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupFiltersHarness />);
    await retype(page, country(root), "RS");
    await submit(root);
    await expect(filteredOut(root, "SKP")).toBeVisible();

    await retype(page, country(root), "MK");
    await expect(filteredOut(root, "SKP")).toHaveCount(0);
    await submit(root);
    await expect(submitted(root)).toHaveText('[["country","MK"],["city","1"]]');
  });

  test("with clearOnFiltersChange, changing the country clears the city with source api", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupFiltersHarness clearOnFiltersChange />);
    await retype(page, country(root), "RS");

    await expect(city(root)).toHaveValue("");
    await expect(hiddenCity(root)).toHaveValue("");
    const changes = (await loggedEvents(root)).filter(
      (event) => event.name === "onChange",
    );
    expect(changes).toEqual([
      expect.objectContaining({ value: null, previousValue: 1, source: "api" }),
    ]);
    expect(await requestLines(root)).toEqual([]);
  });

  test("nothing is cleared or flagged when the app changes the value with the filters", async ({
    mount,
  }) => {
    for (const clearOnFiltersChange of [true, false]) {
      const root = await mount(
        <LookupFiltersHarness clearOnFiltersChange={clearOnFiltersChange} />,
      );
      await root.getByRole("button", { name: "Load Belgrade" }).click();

      await expect(city(root)).toHaveValue("BEG");
      await expect(hiddenCity(root)).toHaveValue("5");
      expect(
        (await loggedEvents(root)).filter((event) => event.name === "onChange"),
      ).toEqual([]);
      await submit(root);
      await expect(submitted(root)).toHaveText(
        '[["country","RS"],["city","5"]]',
      );
      await root.unmount();
    }
  });

  test("the city's suggestions, its code check and its picker's query carry the country", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupFiltersHarness />);
    await retype(page, city(root), "s", "ArrowDown");
    await expect(page.getByRole("listbox", { name: "City" })).toBeVisible();
    await expect.poll(() => requestLines(root)).toContain('search "s" MK');
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await retype(page, country(root), "BG");
    await retype(page, city(root), "PDV");
    await expect(hiddenCity(root)).toHaveValue("9");

    await retype(page, city(root), "SKP", "Tab");
    await expect(
      root
        .locator(".gridkit-forms-message-text")
        .filter({ hasText: "No record has the code “SKP”" }),
    ).toBeVisible();

    await city(root).focus();
    await page.keyboard.press("Escape");
    await page.keyboard.press("F4");
    const grid = page
      .getByRole("dialog", { name: "Choose City" })
      .getByRole("grid");
    await expect(
      grid.locator('[role="row"] > [role="gridcell"]:first-child'),
    ).toHaveText(["SOF", "PDV", "VAR"]);

    const lines = await requestLines(root);
    expect(lines).toContain('search "s" MK');
    expect(
      lines.some((line) => /^(matchCode|search) "PDV" BG$/.test(line)),
    ).toBe(true);
    expect(
      lines.some((line) => /^(matchCode|search) "SKP" BG$/.test(line)),
    ).toBe(true);
    expect(lines.some((line) => /^load ".*" BG$/.test(line))).toBe(true);
    // Every request names the country chosen when it was asked.
    expect(lines.filter((line) => !/ (MK|BG)$/.test(line))).toEqual([]);
  });
});

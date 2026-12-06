// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { loggedEvents } from "./support/forms/loggedEvents";
import MultiSelectHarness from "./support/forms/MultiSelectHarness";
import SelectHarness from "./support/forms/SelectHarness";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Country" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Country" });
}

function option(page: Page, name: string): Locator {
  return page.getByRole("option", { name, exact: true });
}

function status(page: Page): Locator {
  return page.locator(".gridkit-forms-choice-status");
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

function hiddenValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="country"]');
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

test.describe("Select, with a source", () => {
  test("opening asks the source, showing that it loads, then its options", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness source={{}} />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(status(page)).toHaveText("Loading…");
    await expect(status(page)).toHaveClass(/is-loading/);
    await expect(listbox(page)).toHaveAttribute("aria-busy", "true");
    await expect(option(page, "Austria")).toBeVisible();
    await expect(status(page)).toHaveCount(0);
    await expect(listbox(page)).not.toHaveAttribute("aria-busy", "true");
    await expect(requests(root)).toHaveText(['search "" 0', 'answer "" 0']);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("br");
  });

  test("typing waits for a pause, and an older answer is never shown", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SelectHarness
        searchable
        source={{ delay: 100, firstTextDelay: 1500 }}
      />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Austria")).toBeVisible();

    await page.keyboard.type("a");
    await expect(requests(root).last()).toHaveText('search "a" 0');
    await page.keyboard.type("n");
    await expect(requests(root).last()).toHaveText('answer "an" 0');

    await expect(page.getByRole("option")).toHaveText([
      "Canada",
      "France",
      "Germany",
      "Japan",
      "Netherlands",
    ]);
    await expect(requests(root)).toContainText(['abort "a"']);
    await expect(requests(root)).not.toContainText(['answer "a" 0']);
    await expect(announcement(root)).toHaveText("5 results");
  });

  test("typing fast asks only for the last text", async ({ mount, page }) => {
    const root = await mount(
      <SelectHarness searchable source={{ delay: 50, debounce: 300 }} />,
    );
    await control(root).focus();
    await page.keyboard.type("fra");

    await expect(option(page, "France")).toBeVisible();
    const searches = (await requests(root).allTextContents()).filter((line) =>
      line.startsWith("search"),
    );
    expect(searches).toEqual(['search "fra" 0']);
  });

  test("a failed request says so and offers to try again", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness source={{ delay: 100 }} />);
    await root.getByRole("button", { name: "Fail next request" }).click();
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(status(page)).toHaveText("Couldn't load the options.");
    await expect(status(page)).toHaveClass(/is-error/);
    await expect(announcement(root)).toHaveText("Couldn't load the options.");
    const retry = option(page, "Try again");
    await expect(retry).toHaveClass(/is-retry/);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(option(page, "Austria")).toBeVisible();
    await expect(retry).toHaveCount(0);
  });

  test("the list loads the next page as it nears its end", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SelectHarness many={100} source={{ delay: 50, pageSize: 20 }} />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Option 1")).toBeVisible();
    await expect(option(page, "Option 1")).toHaveAttribute(
      "aria-setsize",
      "-1",
    );

    await page.keyboard.press("End");
    await expect(requests(root)).toContainText(['answer "" 20']);
    await expect
      .poll(async () => {
        await page.keyboard.press("End");
        return option(page, "Option 100").count();
      })
      .toBe(1);
    await expect(option(page, "Option 100")).toBeVisible();
    await expect(option(page, "Option 100")).toHaveAttribute(
      "aria-setsize",
      "100",
    );
  });

  test("a source that counts its matches gives the list its size", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SelectHarness
        many={100}
        source={{ delay: 50, pageSize: 20, total: true }}
      />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Option 1")).toHaveAttribute(
      "aria-setsize",
      "100",
    );
  });

  test("a value not loaded shows its label once resolved", async ({
    mount,
  }) => {
    const root = await mount(
      <SelectHarness defaultValue="jp" source={{ resolve: true }} />,
    );

    await expect(control(root)).toHaveText("Loading…");
    await expect(root.locator(".gridkit-forms-select-value")).toHaveClass(
      /is-resolving/,
    );
    await expect(control(root)).toHaveText("Japan");
    await expect(requests(root)).toHaveText(["resolve jp"]);
  });

  test("a value the source no longer has stays, marked, with a warning once the field is left", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SelectHarness defaultValue="zz" source={{ resolve: true }} />,
    );

    await expect(root.locator(".gridkit-forms-select-value")).toHaveClass(
      /is-missing/,
    );
    await expect(control(root)).toHaveText("zz");
    await expect(hiddenValue(root)).toHaveValue("zz");
    await expect(root.locator(".gridkit-forms-message")).toHaveCount(0);
    await control(root).focus();
    await page.keyboard.press("Tab");
    await expect(root.getByText("“zz” is no longer available")).toBeVisible();

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([["country", "zz"]]),
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Austria")).toBeVisible();
  });

  test('with showMessages="always" the missing-value warning shows at once', async ({
    mount,
  }) => {
    const root = await mount(
      <SelectHarness
        defaultValue="zz"
        source={{ resolve: true }}
        showMessages="always"
      />,
    );
    await expect(root.locator(".gridkit-forms-select-value")).toHaveClass(
      /is-missing/,
    );
    await expect(root.locator(".gridkit-forms-message")).toHaveText([
      "Warning: “zz” is no longer available",
    ]);
  });

  test("the handle's reload asks the source again", async ({ mount, page }) => {
    const root = await mount(<SelectHarness source={{ delay: 50 }} />);
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Austria")).toBeVisible();
    await page.keyboard.press("Escape");
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Austria")).toBeVisible();
    const before = (await requests(root).allTextContents()).length;

    await root.getByRole("button", { name: "Reload" }).click();
    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Austria")).toBeVisible();
    await expect
      .poll(async () => (await requests(root).allTextContents()).length)
      .toBeGreaterThan(before);
  });

  test("select all with every key from the source chooses past the loaded page", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness
        many={60}
        selectAll
        source={{ delay: 50, pageSize: 20, allKeys: true }}
      />,
    );
    await root.getByRole("combobox", { name: "Countries" }).focus();
    await page.keyboard.press("ArrowDown");
    const all = option(page, "Select all");
    await expect(all).toBeVisible();
    await all.click();

    await expect(all).toHaveAttribute("aria-checked", "true");
    await expect(
      root.locator('input[type="hidden"][name="countries"]'),
    ).toHaveCount(60);
  });

  test("select all without every key chooses the loaded options", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiSelectHarness
        many={60}
        selectAll
        source={{ delay: 50, pageSize: 20 }}
      />,
    );
    await root.getByRole("combobox", { name: "Countries" }).focus();
    await page.keyboard.press("ArrowDown");
    const all = option(page, "Select all 20 loaded");
    await all.click();

    await expect(
      root.locator('input[type="hidden"][name="countries"]'),
    ).toHaveCount(20);
  });
});

test.describe("Select, a long list", () => {
  test("100,000 options open in a moment, and a search finds one near the end", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable many={100000} />);
    await control(root).focus();
    const start = Date.now();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Option 1")).toBeVisible();
    const opened = Date.now() - start;
    test.info().annotations.push({
      type: "timing",
      description: `100,000 options opened in ${String(opened)}ms`,
    });

    expect(await page.getByRole("option").count()).toBeLessThan(100);
    await page.keyboard.press("Escape");
    const searched = Date.now();
    await page.keyboard.type("99999");
    await expect(option(page, "Option 99999")).toBeVisible();
    test.info().annotations.push({
      type: "timing",
      description: `typing a search over them took ${String(Date.now() - searched)}ms`,
    });
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("n99999");
  });
});

test.describe("Select, free text", () => {
  test("allowCustomValue commits text no label matches as the key, and a label's text as its option", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable allowCustomValue />);
    await control(root).focus();
    await page.keyboard.type("Atlantis");
    await expect(page.getByRole("option")).toHaveCount(0);
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveValue("Atlantis");
    await expect(control(root)).toHaveValue("Atlantis");

    await control(root).fill("");
    await page.keyboard.type("france");
    await page.keyboard.press("Tab");
    await expect(hiddenValue(root)).toHaveValue("fr");
    await expect(control(root)).toHaveValue("France");
  });

  test("onCreate adds a row for new text, whose option is chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable create="now" />);
    await control(root).focus();
    await page.keyboard.type("Peru");
    const create = option(page, "Create “Peru”");

    await expect(create).toHaveClass(/is-create/);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("peru");
    await expect(control(root)).toHaveValue("Peru");
    const created = (await loggedEvents(root)).filter(
      (event) => event.name === "onCreate",
    );
    expect(created.map((event) => [event.value, event.native])).toEqual([
      ["Peru", "keydown"],
    ]);
  });

  test("an awaited create shows it waits, and a failed one says so", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable create="fail" />);
    await control(root).focus();
    await page.keyboard.type("Peru");
    await option(page, "Create “Peru”").click();

    await expect(option(page, "Create “Peru”")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(status(page)).toHaveText("Couldn't create “Peru”");
    await expect(hiddenValue(root)).toHaveValue("");
  });

  test("an awaited create chooses its option once it arrives", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SelectHarness searchable create="later" />);
    await control(root).focus();
    await page.keyboard.type("Chile");
    await option(page, "Create “Chile”").click();

    await expect(hiddenValue(root)).toHaveValue("chile");
    await expect(listbox(page)).toHaveCount(0);
  });
});

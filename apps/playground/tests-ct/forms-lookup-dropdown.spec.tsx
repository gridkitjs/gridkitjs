// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupDropdownHarness from "./support/forms/LookupDropdownHarness";
import { backgroundIn } from "./support/forms/palette";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function dropdown(page: Page): Locator {
  return page.locator(".gridkit-forms-lookup-dropdown");
}

function grid(page: Page): Locator {
  return dropdown(page).getByRole("grid", { name: "Customer" });
}

/** The grid's cell holding `code`, its row's first. */
function cell(page: Page, code: string): Locator {
  return grid(page).getByRole("gridcell", { name: code, exact: true });
}

/** The codes of the rows the grid shows, in order. */
async function shownCodes(page: Page): Promise<string[]> {
  return grid(page)
    .locator('[role="row"] > [role="gridcell"]:first-child')
    .allTextContents();
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

/** The events logged, as `name source|trigger`. */
async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) =>
    [event.name, event.trigger ?? event.source].join(" "),
  );
}

/** Opens the dropdown on `text` and moves focus to the grid's first row. */
async function intoGrid(
  root: MountResult,
  page: Page,
  text: string,
): Promise<void> {
  await typeInto(control(root), text);
  await expect(grid(page)).toBeVisible();
  await page.keyboard.press("ArrowDown");
}

test.describe("Lookup, dropdown grid", () => {
  test("typing shows a grid of the records that match, under the picker's columns", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await expect(control(root)).toHaveAttribute("aria-haspopup", "grid");
    await typeInto(control(root), "C-002");

    await expect(grid(page)).toBeVisible();
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(grid(page).getByRole("columnheader")).toHaveText([
      "Code",
      "Name",
      "City",
      "VAT",
    ]);
    expect(await shownCodes(page)).toEqual([
      "C-0020",
      "C-0021",
      "C-0022",
      "C-0023",
      "C-0024",
      "C-0025",
      "C-0026",
      "C-0027",
      "C-0028",
      "C-0029",
    ]);
    await expect(control(root)).toHaveAttribute("aria-expanded", "true");
    const contentId = await dropdown(page)
      .locator(".gridkit-forms-lookup-dropdown-content")
      .getAttribute("id");
    await expect(control(root)).toHaveAttribute(
      "aria-controls",
      contentId ?? "missing",
    );
    await expect(control(root)).toBeFocused();
  });

  test("↓ moves focus to the first row, and ↑ from it back to the field with the grid open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await intoGrid(root, page, "C-002");
    await expect(cell(page, "C-0020")).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(cell(page, "C-0021")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(cell(page, "C-0020")).toBeFocused();
    await page.keyboard.press("ArrowUp");

    await expect(control(root)).toBeFocused();
    await expect(grid(page)).toBeVisible();
    await expect(control(root)).toHaveValue("C-002");
    expect(await eventNames(root)).not.toContain("onCommit enter");
  });

  test("Enter on a row chooses it as a pick, closes the grid and focuses the field", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await intoGrid(root, page, "C-002");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    await expect(control(root)).toHaveValue("C-0021");
    await expect(root.getByTestId("records")).toHaveText("C-0021");
    expect(await eventNames(root)).toEqual([
      "onChange picker",
      "onCommit picker",
    ]);
  });

  test("a click on a row chooses it, and the field keeps focus", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await typeInto(control(root), "C-003");
    await cell(page, "C-0034").click();

    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    await expect(control(root)).toHaveValue("C-0034");
    expect(await eventNames(root)).toEqual([
      "onChange picker",
      "onCommit picker",
    ]);
  });

  test("Escape in the grid closes it, focus goes back to the field and the text stays", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await intoGrid(root, page, "C-002");
    await page.keyboard.press("Escape");

    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    await expect(control(root)).toHaveValue("C-002");
    expect(await eventNames(root)).toEqual([]);
  });

  test("Tab and Shift+Tab in the grid close it and focus the field, which goes on from there", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await intoGrid(root, page, "C-0021");
    await page.keyboard.press("Tab");

    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    expect(await eventNames(root)).toEqual([]);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+Tab");
    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();

    // Tab from the field reads the typed code and moves on.
    await page.keyboard.press("Tab");
    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    await expect(root.getByTestId("records")).toHaveText("C-0021");
  });

  test("a printable key in the grid goes back to the field and is typed there", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await intoGrid(root, page, "C-00");
    await expect(cell(page, "C-0001")).toBeFocused();
    await page.keyboard.press("4");

    await expect(control(root)).toBeFocused();
    await expect(control(root)).toHaveValue("C-004");
    await expect(grid(page)).toBeVisible();
    await expect.poll(() => shownCodes(page)).toContain("C-0040");
  });

  test("Enter in the field reads the typed code, with the grid open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness />);
    await typeInto(control(root), "C-0007");
    await expect(grid(page)).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(dropdown(page)).toHaveCount(0);
    await expect(root.getByTestId("records")).toHaveText("C-0007");
    expect(await eventNames(root)).toEqual([
      "onChange typing",
      "onCommit enter",
    ]);
  });

  test("a local list sorts by a header; a source's pages do not, and load on as the grid scrolls", async ({
    mount,
    page,
  }) => {
    const local = await mount(<LookupDropdownHarness />);
    await typeInto(control(local), "C-002");
    const sortToggle = grid(page)
      .getByRole("columnheader", { name: "Code" })
      .locator(".gridkit-header-sort-toggle");
    await sortToggle.click();
    await sortToggle.click();
    await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0029");
    await expect(control(local)).toBeFocused();
    await local.unmount();

    const server = await mount(<LookupDropdownHarness records="server" />);
    await typeInto(control(server), "c");
    await expect(cell(page, "C-0001")).toBeVisible();
    await expect(grid(page).locator(".gridkit-header-sort-toggle")).toHaveCount(
      0,
    );
    await dropdown(page)
      .locator(".gridkit-data-grid-tables")
      .evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
    await expect(
      requests(server).filter({ hasText: 'search "c" 20' }),
    ).toHaveCount(1);
  });

  test("with several values a row chosen joins the chips and clears the code", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupDropdownHarness multiple defaultValue={3} />,
    );
    await intoGrid(root, page, "C-001");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(dropdown(page)).toHaveCount(0);
    await expect(control(root)).toBeFocused();
    await expect(control(root)).toHaveValue("");
    await expect(root.locator(".gridkit-forms-chip-label")).toHaveText([
      /C-0003/,
      /C-0011/,
    ]);
  });

  // The warning naming it is written in development builds only, and the
  // component tests run a production build.
  test("an option without data is left out of the grid", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness bareOption />);
    await typeInto(control(root), "C-000");

    await expect(cell(page, "C-0002")).toBeVisible();
    await expect(cell(page, "C-0001")).toHaveCount(0);
  });

  test("10,000 records open within 500 ms of ↓, and a row moves within 50 ms", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupDropdownHarness records="large" />);
    // The time from ↓ to the grid's first row, measured in the page. The
    // source answers at once, so this holds its answer and the drawing of
    // the rows after it.
    const opened = await control(root).evaluate(
      (input) =>
        new Promise<number>((resolve) => {
          const start = performance.now();
          const observer = new MutationObserver(() => {
            const row = document.querySelector(
              '.gridkit-forms-lookup-dropdown [role="gridcell"]',
            );
            if (row !== null) {
              observer.disconnect();
              resolve(performance.now() - start);
            }
          });
          observer.observe(document.body, { childList: true, subtree: true });
          input.focus();
          input.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
          );
        }),
    );
    await expect(grid(page)).toBeVisible();

    await page.keyboard.press("ArrowDown");
    await expect(cell(page, "R-00001")).toBeFocused();
    const moved = await page.evaluate(async () => {
      const start = performance.now();
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
      while (
        document.activeElement?.textContent !== "R-00002" &&
        performance.now() - start < 2000
      ) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return performance.now() - start;
    });
    test
      .info()
      .annotations.push(
        { type: "timing", description: `open: ${opened.toFixed(1)} ms` },
        { type: "timing", description: `row move: ${moved.toFixed(1)} ms` },
      );
    await expect(cell(page, "R-00002")).toBeFocused();
    // Shared CI runners are slower than a desktop, so they get headroom.
    const slack = process.env.CI === undefined ? 1 : 4;
    expect(opened).toBeLessThan(500 * slack);
    expect(moved).toBeLessThan(50 * slack);
  });
});

test.describe("Lookup, dropdown grid in a wrapper's colour scheme", () => {
  for (const { page: pageScheme, wrapper, other } of [
    { page: "light", wrapper: "gridkit-dark", other: "gridkit-light" },
    { page: "dark", wrapper: "gridkit-light", other: "gridkit-dark" },
  ] as const) {
    test(`on a ${pageScheme} page, the grid draws the palette of a .${wrapper} wrapper`, async ({
      mount,
      page,
    }) => {
      await page.emulateMedia({ colorScheme: pageScheme });
      const root = await mount(
        <div className={wrapper}>
          <LookupDropdownHarness />
        </div>,
      );
      await typeInto(control(root), "C-002");
      await expect(grid(page)).toBeVisible();

      const header = dropdown(page).locator(".gridkit-grid-header");
      expect(await backgroundIn(header, "--gridkit-header-bg", wrapper)).toBe(
        true,
      );
      expect(await backgroundIn(header, "--gridkit-header-bg", other)).toBe(
        false,
      );
    });
  }
});

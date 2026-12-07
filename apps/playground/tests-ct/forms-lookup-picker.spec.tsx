// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupGridHarness from "./support/forms/LookupGridHarness";
import { backgroundIn } from "./support/forms/palette";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose Customer" });
}

function grid(page: Page): Locator {
  return dialog(page).getByRole("grid", { name: "Choose Customer" });
}

/** The dialog's search field labelled `label`, not the grid toolbar's. */
function searchField(page: Page, label = "Search"): Locator {
  return dialog(page)
    .locator(".gridkit-forms-lookup-search")
    .getByRole("textbox", { name: label });
}

/** The grid's row holding `code`. */
function row(page: Page, code: string): Locator {
  return grid(page).getByRole("row").filter({ hasText: code });
}

/** The grid's cell holding `code`, the row's first. */
function cell(page: Page, code: string): Locator {
  return grid(page).getByRole("gridcell", { name: code, exact: true });
}

/** The codes of the rows the grid shows, in order. */
async function shownCodes(page: Page): Promise<string[]> {
  return grid(page)
    .locator('[role="row"] > [role="gridcell"]:first-child')
    .allTextContents();
}

/** The sort toggle in the header of the column named `name`. */
function sortToggle(page: Page, name: string): Locator {
  return grid(page)
    .getByRole("columnheader", { name })
    .locator(".gridkit-header-sort-toggle");
}

function chooseButton(page: Page): Locator {
  return dialog(page).getByRole("button", { name: "Choose", exact: true });
}

function hiddenValues(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="customer"]');
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

async function openPicker(root: MountResult, page: Page): Promise<void> {
  await control(root).focus();
  await page.keyboard.press("F4");
  await expect(grid(page)).toBeVisible();
}

/** The events logged, as `name source|trigger`. */
async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) =>
    [event.name, event.trigger ?? event.source].join(" "),
  );
}

async function commitEvent(root: MountResult) {
  return (await loggedEvents(root)).find((event) => event.name === "onCommit");
}

test.describe("Lookup picker grid", () => {
  test.describe("client mode", () => {
    test("the grid shows the rows labelled by the title, and a double-click chooses one", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness />);
      await openPicker(root, page);
      await expect(row(page, "C-0001")).toBeVisible();
      expect((await shownCodes(page)).length).toBe(40);

      await cell(page, "C-0003").dblclick();

      await expect(dialog(page)).toBeHidden();
      await expect(control(root)).toBeFocused();
      await expect(control(root)).toHaveValue("C-0003");
      await expect(hiddenValues(root)).toHaveValue("3");
      await expect(root.getByTestId("records")).toHaveText("C-0003");
      const commit = await commitEvent(root);
      expect(commit?.trigger).toBe("picker");
      expect(commit?.source).toBe("picker");
    });

    test("the search narrows the rows as it is typed, by the label and description or by each field", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness />);
      await openPicker(root, page);

      await typeInto(searchField(page), "elm");
      await expect.poll(() => shownCodes(page)).toEqual(["C-0005", "C-0025"]);

      await searchField(page).fill("");
      await expect.poll(async () => (await shownCodes(page)).length).toBe(40);
    });

    test("search fields of the app's narrow by each field, together", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness searchFields />);
      await openPicker(root, page);

      await typeInto(searchField(page, "Name"), "trading");
      await expect.poll(async () => (await shownCodes(page)).length).toBe(20);
      await typeInto(searchField(page, "Code"), "C-001");
      await expect
        .poll(() => shownCodes(page))
        .toEqual([
          "C-0010",
          "C-0011",
          "C-0012",
          "C-0013",
          "C-0014",
          "C-0015",
          "C-0016",
          "C-0017",
          "C-0018",
          "C-0019",
        ]);
    });

    test("the text typed in the lookup opens as the search", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness />);
      await typeInto(control(root), "cedar");
      await page.keyboard.press("F4");

      await expect(searchField(page)).toHaveValue("cedar");
      await expect.poll(() => shownCodes(page)).toEqual(["C-0003", "C-0023"]);
    });

    test("Enter on a row chooses it", async ({ mount, page }) => {
      const root = await mount(<LookupGridHarness />);
      await openPicker(root, page);
      await page.keyboard.press("ArrowDown");
      await expect(cell(page, "C-0001")).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(cell(page, "C-0002")).toBeFocused();

      await page.keyboard.press("Enter");

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveValue("2");
      await expect(control(root)).toBeFocused();
      expect((await commitEvent(root))?.trigger).toBe("picker");
    });

    test("a click selects a row, and Choose commits it", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness />);
      await openPicker(root, page);
      await expect(chooseButton(page)).toHaveAttribute("aria-disabled", "true");

      await cell(page, "C-0004").click();
      await expect(row(page, "C-0004")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await cell(page, "C-0006").click();
      await expect(row(page, "C-0004")).toHaveAttribute(
        "aria-selected",
        "false",
      );
      await chooseButton(page).click();

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveValue("6");
      await expect(root.getByTestId("records")).toHaveText("C-0006");
    });

    test("Ctrl+Enter on the selected row chooses it, not unselecting it first", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness value={[7]} />);
      await openPicker(root, page);
      await cell(page, "C-0004").click();
      await expect(cell(page, "C-0004")).toBeFocused();

      await page.keyboard.press("Control+Enter");

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveValue("4");
    });

    test("Cancel and Escape change nothing", async ({ mount, page }) => {
      const root = await mount(<LookupGridHarness value={[7]} />);
      await openPicker(root, page);
      await cell(page, "C-0004").click();
      await dialog(page).getByRole("button", { name: "Cancel" }).click();

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveValue("7");

      await openPicker(root, page);
      await cell(page, "C-0009").click();
      await page.keyboard.press("Escape");

      await expect(dialog(page)).toBeHidden();
      await expect(control(root)).toBeFocused();
      await expect(hiddenValues(root)).toHaveValue("7");
      expect(await eventNames(root)).toEqual([
        "onPickerOpenChange open",
        "onPickerOpenChange close",
        "onPickerOpenChange open",
        "onPickerOpenChange close",
      ]);
    });

    test("the value is selected on opening, and the grid keeps it after a choice", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness value={[12]} />);
      await openPicker(root, page);
      await expect(row(page, "C-0012")).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await cell(page, "C-0015").dblclick();
      await openPicker(root, page);

      await expect(row(page, "C-0015")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(row(page, "C-0012")).toHaveAttribute(
        "aria-selected",
        "false",
      );
    });

    test("with several values, clicks toggle rows, the strip follows, a chip unticks one and Ctrl+Enter commits", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness multiple value={[1]} />);
      await openPicker(root, page);
      const strip = dialog(page).getByRole("list", { name: "Chosen records" });
      await expect(strip.getByRole("listitem")).toHaveCount(1);
      await expect(row(page, "C-0001")).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await cell(page, "C-0004").click();
      await cell(page, "C-0006").click();
      await expect(strip.getByRole("listitem")).toHaveCount(3);
      await strip.getByRole("button", { name: "Remove C-0001" }).click();
      await expect(row(page, "C-0001")).toHaveAttribute(
        "aria-selected",
        "false",
      );
      await cell(page, "C-0004").click();
      await expect(strip.getByRole("listitem")).toHaveCount(1);

      await page.keyboard.press("Control+Enter");

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveCount(1);
      await expect(hiddenValues(root)).toHaveValue("6");
      await expect(root.getByTestId("records")).toHaveText("C-0006");
    });

    test("with several values, a double-click toggles a row twice and Enter does not choose", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness multiple />);
      await openPicker(root, page);

      await cell(page, "C-0002").dblclick();
      await expect(dialog(page)).toBeVisible();
      await expect(row(page, "C-0002")).toHaveAttribute(
        "aria-selected",
        "false",
      );
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toBeVisible();
      await expect(hiddenValues(root)).toHaveCount(0);
    });

    test("a column template and a toolbar come through gridProps", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness customGrid />);
      await openPicker(root, page);

      await expect(
        row(page, "C-0001").locator("strong.harness-name"),
      ).toHaveText("ACME TRADING LTD");
      await expect(dialog(page).getByRole("toolbar")).toBeVisible();

      await sortToggle(page, "Name").click();
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0021");
      await sortToggle(page, "Name").click();
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0020");
    });

    test("a column menu opens above the dialog, and the first Escape closes only the menu", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness customGrid />);
      await openPicker(root, page);

      await grid(page)
        .getByRole("columnheader", { name: "City" })
        .click({ button: "right" });
      const menu = page.getByRole("menu", { name: "City column menu" });
      await expect(menu).toBeVisible();
      const onTop = await menu.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return hit !== null && element.contains(hit);
      });
      expect(onTop).toBe(true);

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(dialog(page)).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeHidden();
      await expect(control(root)).toBeFocused();
    });

    test("the picker button is out of the tab order, sized as a date input's calendar button, its icon as a select's chevron", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness compare />);
      const button = root.getByRole("button", { name: "Search for Customer" });
      const calendar = root.locator(".gridkit-forms-calendar-button");
      const chevron = root.locator(".gridkit-forms-select-chevron svg");
      await expect(button).toHaveAttribute("tabindex", "-1");
      await expect(button).toHaveClass(/gridkit-forms-picker-button/);

      const size = async (locator: Locator) => {
        const box = await locator.boundingBox();
        return [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
      };
      expect(await size(button)).toEqual(await size(calendar));
      expect(await size(button.locator("svg"))).toEqual(await size(chevron));
      for (const property of ["color", "padding-top", "border-radius"]) {
        const style = (locator: Locator) =>
          locator.evaluate(
            (element, name) => getComputedStyle(element).getPropertyValue(name),
            property,
          );
        expect(await style(button)).toBe(await style(calendar));
      }

      await button.click();
      await expect(grid(page)).toBeVisible();
    });
  });

  test.describe("server mode", () => {
    test("opening asks for the first page at once, and the grid shows it with the total", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server />);
      await openPicker(root, page);

      await expect
        .poll(() => shownCodes(page))
        .toEqual([
          "C-0001",
          "C-0002",
          "C-0003",
          "C-0004",
          "C-0005",
          "C-0006",
          "C-0007",
          "C-0008",
          "C-0009",
          "C-0010",
        ]);
      await expect(requests(root)).toHaveText([
        'load {"text":""} unsorted 0',
        'answer {"text":""} unsorted 0',
      ]);
      await expect(dialog(page)).toContainText("of 51");
    });

    test("typing searches after a pause, Enter at once, and each search starts at the first page", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server />);
      await openPicker(root, page);
      await expect(requests(root)).toHaveCount(2);
      await dialog(page).getByRole("button", { name: "Next" }).click();
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0011");

      await typeInto(searchField(page), "c-02");
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0200");
      await expect(requests(root).last()).toHaveText(
        'answer {"text":"c-02"} unsorted 0',
      );
      expect(
        (await requests(root).allTextContents())
          .filter((line) => line.startsWith("load"))
          .slice(0, 2),
      ).toEqual(['load {"text":""} unsorted 0', 'load {"text":""} unsorted 1']);

      await typeInto(searchField(page), "1");
      await page.keyboard.press("Enter");
      await expect(requests(root).last()).toHaveText(
        'answer {"text":"c-021"} unsorted 0',
      );
      await expect(dialog(page)).toBeVisible();
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0210");
    });

    test("an answer to an older search is ignored", async ({ mount, page }) => {
      const root = await mount(<LookupGridHarness server slowText="C-01" />);
      await openPicker(root, page);
      await expect(requests(root)).toHaveCount(2);

      await typeInto(searchField(page), "C-01");
      await expect(requests(root).last()).toHaveText(
        'load {"text":"C-01"} unsorted 0',
      );
      await typeInto(searchField(page), "2");
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0120");
      await expect(requests(root).last()).toHaveText(
        'answer {"text":"C-01"} unsorted 0',
        { timeout: 3000 },
      );

      expect((await shownCodes(page))[0]).toBe("C-0120");
    });

    test("the grid's sort and page go into the query", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server customGrid />);
      await openPicker(root, page);
      await expect(requests(root)).toHaveCount(2);

      await sortToggle(page, "Code").click();
      await expect(requests(root).last()).toHaveText(
        'answer {"text":""} code:asc 0',
      );
      await sortToggle(page, "Code").click();
      await expect(requests(root).last()).toHaveText(
        'answer {"text":""} code:desc 0',
      );
      await expect
        .poll(async () => (await shownCodes(page))[0])
        .toMatch(/^x-100$/i);

      await dialog(page).getByRole("button", { name: "Next" }).click();
      await expect(requests(root).last()).toHaveText(
        'answer {"text":""} code:desc 1',
      );
      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0492");
    });

    test("the value is selected on opening though its row is on another page, and Choose commits a row of another page", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server value={[25]} />);
      await openPicker(root, page);
      await expect(chooseButton(page)).not.toHaveAttribute("aria-disabled");

      await dialog(page).getByRole("button", { name: "Next" }).click();
      await dialog(page).getByRole("button", { name: "Next" }).click();
      await expect(row(page, "C-0025")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await cell(page, "C-0027").click();
      await chooseButton(page).click();

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveValue("27");
      await expect(root.getByTestId("records")).toHaveText("C-0027");
    });

    test("several values chosen across pages commit together", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server multiple />);
      await openPicker(root, page);
      await cell(page, "C-0002").click();
      await dialog(page).getByRole("button", { name: "Next" }).click();
      await cell(page, "C-0013").click();
      await chooseButton(page).click();

      await expect(dialog(page)).toBeHidden();
      await expect(hiddenValues(root)).toHaveCount(2);
      await expect(root.getByTestId("records")).toHaveText("C-0002,C-0013");
    });

    test("a failed load says so, and Try again asks again", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server />);
      await root.getByRole("button", { name: "Fail next request" }).click();
      await openPicker(root, page);

      await expect(dialog(page)).toContainText("Couldn't load the options.");
      await dialog(page).getByRole("button", { name: "Try again" }).click();

      await expect.poll(async () => (await shownCodes(page))[0]).toBe("C-0001");
      await expect(requests(root)).toHaveText([
        'load {"text":""} unsorted 0',
        'fail {"text":""} unsorted 0',
        'load {"text":""} unsorted 0',
        'answer {"text":""} unsorted 0',
      ]);
    });

    test("closing the dialog drops the request in flight", async ({
      mount,
      page,
    }) => {
      const root = await mount(<LookupGridHarness server delay={400} />);
      await openPicker(root, page);
      await expect(requests(root)).toHaveCount(1);

      await page.keyboard.press("Escape");

      await expect(requests(root).last()).toHaveText(
        'abort {"text":""} unsorted 0',
      );
    });
  });
});

test.describe("Lookup picker grid under forced colours", () => {
  test("a chosen row takes the system's selection colours", async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const root = await mount(<LookupGridHarness multiple value={[3]} />);
    await openPicker(root, page);

    const colours = (target: Locator) =>
      target.evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.color = "HighlightText";
        probe.style.backgroundColor = "Highlight";
        document.body.append(probe);
        const system = getComputedStyle(probe);
        const own = getComputedStyle(element);
        const matches =
          own.color === system.color &&
          own.backgroundColor === system.backgroundColor;
        probe.remove();
        return matches;
      });

    expect(await colours(cell(page, "C-0003"))).toBe(true);
    expect(await colours(cell(page, "C-0004"))).toBe(false);
  });
});

test.describe("Lookup picker grid in a wrapper's colour scheme", () => {
  for (const { page: pageScheme, wrapper, other } of [
    { page: "light", wrapper: "gridkit-dark", other: "gridkit-light" },
    { page: "dark", wrapper: "gridkit-light", other: "gridkit-dark" },
  ] as const) {
    test(`on a ${pageScheme} page, the grid and its column menu draw the palette of a .${wrapper} wrapper`, async ({
      mount,
      page,
    }) => {
      await page.emulateMedia({ colorScheme: pageScheme });
      const root = await mount(
        <div className={wrapper}>
          <LookupGridHarness customGrid />
        </div>,
      );
      await openPicker(root, page);

      const header = dialog(page).locator(".gridkit-grid-header");
      expect(await backgroundIn(header, "--gridkit-header-bg", wrapper)).toBe(
        true,
      );
      expect(await backgroundIn(header, "--gridkit-header-bg", other)).toBe(
        false,
      );

      await grid(page)
        .getByRole("columnheader", { name: "City" })
        .click({ button: "right" });
      const menu = page.getByRole("menu", { name: "City column menu" });
      await expect(menu).toBeVisible();
      expect(await backgroundIn(menu, "--gridkit-surface", wrapper)).toBe(true);
    });
  }
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import PeriodInputHarness from "./support/forms/PeriodInputHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

/** 10:00 UTC on Wednesday 25 November 2026. */
const NOW = new Date("2026-11-25T10:00:00Z");

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", {
    name: `Period ${name}`,
    exact: true,
  });
}

function pickerButton(root: MountResult): Locator {
  return root.getByRole("button", { name: "Choose period" });
}

function popup(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose period" });
}

/** The button of `period` in the open picker. */
function period(page: Page, value: string): Locator {
  return popup(page).locator(`[data-gridkit-forms-period="${value}"]`);
}

async function changes(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onChange")
    .map((event) => event.value);
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test.describe("PeriodInput: the period picker", () => {
  test("the button opens this year's months, focused on today's", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness />);
    await expect(pickerButton(root)).toHaveAttribute("aria-haspopup", "dialog");

    await pickerButton(root).click();

    await expect(popup(page)).toBeVisible();
    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("2026");
    await expect(
      popup(page).locator("[data-gridkit-forms-period]"),
    ).toHaveCount(12);
    await expect(period(page, "2026-11")).toBeFocused();
    await expect(period(page, "2026-11")).toHaveClass(/\bis-today\b/);
    const november = await page.evaluate(() =>
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 10, 1)),
    );
    await expect(period(page, "2026-11")).toHaveAccessibleName(
      `${november} 2026`,
    );
    await expect(root.getByTestId("open-changes")).toHaveText("true:button");
  });

  test("a click commits the period with the picker, closes and returns focus", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness defaultValue="2026-03" />);
    await segment(root, "month").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await expect(period(page, "2026-03")).toBeFocused();
    await expect(period(page, "2026-03")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await period(page, "2026-07").click();

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "month")).toBeFocused();
    await expect(eventItems(root)).toHaveText([
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
    ]);
    expect(await changes(root)).toEqual(["2026-07"]);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:picker",
    );
  });

  test("the arrows and Home move through the grid, PageDown turns the year, Enter chooses", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness defaultValue="2026-05" />);
    await segment(root, "month").click();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(period(page, "2026-05")).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expect(period(page, "2026-06")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(period(page, "2026-09")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(period(page, "2026-01")).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("2027");
    await page.keyboard.press("Enter");

    await expect(popup(page)).toHaveCount(0);
    expect(await changes(root)).toEqual(["2027-01"]);
  });

  test("the year buttons move a year; periods outside min and max are disabled", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <PeriodInputHarness min="2026-03" max="2027-02" />,
    );
    await pickerButton(root).click();
    await expect(period(page, "2026-02")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(
      popup(page).getByRole("button", { name: "Previous year" }),
    ).toBeDisabled();

    await period(page, "2026-02").click({ force: true });
    await expect(popup(page)).toBeVisible();
    expect(await changes(root)).toEqual([]);

    await popup(page).getByRole("button", { name: "Next year" }).click();
    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("2027");
    await expect(
      popup(page).getByRole("button", { name: "Next year" }),
    ).toBeDisabled();
    await expect(period(page, "2027-03")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await period(page, "2027-02").click();

    expect(await changes(root)).toEqual(["2027-02"]);
  });

  test("quarters show two to a row", async ({ mount, page }) => {
    const root = await mount(<PeriodInputHarness granularity="quarter" />);
    await pickerButton(root).click();

    await expect(popup(page).locator("[data-gridkit-forms-period]")).toHaveText(
      ["Q1 2026", "Q2 2026", "Q3 2026", "Q4 2026"],
    );
    await expect(period(page, "2026-Q4")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(period(page, "2026-Q2")).toBeFocused();
  });

  test("fiscal months show the calendar month they are", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <PeriodInputHarness granularity="fiscalMonth" fiscalYearStart={4} />,
    );
    await pickerButton(root).click();

    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("FY2027");
    await expect(period(page, "FY2027-P08")).toBeFocused();
    const july = await page.evaluate(() =>
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 6, 1)),
    );
    await expect(
      period(page, "FY2027-P04").locator(".gridkit-forms-period-picker-hint"),
    ).toHaveText(july);
    await expect(period(page, "FY2027-P04")).toHaveAccessibleName("P04 FY2027");

    await period(page, "FY2027-P04").click();
    expect(await changes(root)).toEqual(["FY2027-P04"]);
  });

  test("years show twelve at a time", async ({ mount, page }) => {
    const root = await mount(<PeriodInputHarness granularity="year" />);
    await pickerButton(root).click();

    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("2017 – 2028");
    await popup(page).getByRole("button", { name: "Next years" }).click();
    await expect(
      popup(page).locator(".gridkit-forms-period-picker-title"),
    ).toHaveText("2029 – 2040");
  });

  test("Escape closes it and returns focus to the segment; a press outside, to the button", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness />);
    await segment(root, "year").click();
    await page.keyboard.press("F4");

    await page.keyboard.press("Escape");

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "year")).toBeFocused();

    await pickerButton(root).click();
    await root.getByText("Outside").click();
    await expect(popup(page)).toHaveCount(0);
    await expect(pickerButton(root)).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:escape true:button false:outside",
    );
  });

  test("picker={false} draws no button", async ({ mount }) => {
    const root = await mount(<PeriodInputHarness picker={false} />);
    await expect(segment(root, "month")).toBeVisible();
    await expect(pickerButton(root)).toHaveCount(0);
  });
});

test.describe("The period picker on touch @touch", () => {
  test("a tap on the button opens it and a tap on a month chooses it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness />);
    const button = await pickerButton(root).boundingBox();
    if (button === null) throw new Error("no picker button");
    await page.touchscreen.tap(
      button.x + button.width / 2,
      button.y + button.height / 2,
    );
    await expect(popup(page)).toBeVisible();

    const box = await period(page, "2026-06").boundingBox();
    if (box === null) throw new Error("no period button");
    expect(box.height).toBeGreaterThanOrEqual(44);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

    await expect(popup(page)).toHaveCount(0);
    expect(await changes(root)).toEqual(["2026-06"]);
  });
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import PeriodInputHarness from "./support/forms/PeriodInputHarness";

/** 10:00 UTC on Wednesday 25 November 2026: today in Europe and America alike. */
const NOW = new Date("2026-11-25T10:00:00Z");

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", { name: `Period ${name}`, exact: true });
}

async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

async function lastChange(root: MountResult) {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onChange")
    .at(-1);
}

/** A month as `Intl` writes it in the browser: "November 2026". */
function monthText(page: Page, month: string, locale = "en-US") {
  return page.evaluate(
    ([value, tag]) =>
      new Intl.DateTimeFormat(tag, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${value}-01T00:00:00Z`)),
    [month, locale] as const,
  );
}

/** Copies `text` through the "Next" field, so a real paste can put it anywhere. */
async function copyText(root: MountResult, page: Page, text: string) {
  const next = root.getByRole("textbox", { name: "Next" });
  await next.fill(text);
  await next.selectText();
  await page.keyboard.press("ControlOrMeta+c");
}

test.describe("PeriodInput: typing each granularity", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("a month types in the locale's order and reports its days", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness />);
    await segment(root, "month").click();
    await page.keyboard.type("11202");
    await root.getByRole("button", { name: "Clear events" }).click();
    await expect(eventItems(root)).toHaveCount(0);

    await page.keyboard.type("6");

    expect(await segmentTexts(root)).toEqual(["11", "2026"]);
    await expect(eventItems(root)).toHaveText([
      "onBeforeInput typing",
      "onInput typing",
      "onBeforeChange typing",
      "onChange typing",
      "onValidate typing",
    ]);
    expect(await lastChange(root)).toMatchObject({
      value: "2026-11",
      text: "11/2026",
      range: { start: "2026-11-01", end: "2026-12-01" },
      formatted: await monthText(page, "2026-11"),
      segment: "year",
    });
  });

  test("ja-JP writes the year first", async ({ mount, page }) => {
    const root = await mount(<PeriodInputHarness locale="ja-JP" />);
    await segment(root, "year").click();
    await page.keyboard.type("202611");

    expect(await segmentTexts(root)).toEqual(["2026", "11"]);
    expect(await lastChange(root)).toMatchObject({ value: "2026-11" });
  });

  test("a quarter and a year", async ({ mount, page }) => {
    const quarter = await mount(<PeriodInputHarness granularity="quarter" />);
    await segment(quarter, "quarter").click();
    await page.keyboard.type("32026");
    expect(await segmentTexts(quarter)).toEqual(["3", "2026"]);
    expect(await lastChange(quarter)).toMatchObject({
      value: "2026-Q3",
      text: "Q3 2026",
      range: { start: "2026-07-01", end: "2026-10-01" },
      formatted: "Q3 2026",
    });
    await quarter.unmount();

    const year = await mount(<PeriodInputHarness granularity="year" />);
    await segment(year, "year").click();
    await page.keyboard.type("2026");
    expect(await lastChange(year)).toMatchObject({
      value: "2026",
      range: { start: "2026-01-01", end: "2027-01-01" },
    });
  });

  test("fiscal periods count from an April start, named by the year they end in", async ({
    mount,
    page,
  }) => {
    const month = await mount(
      <PeriodInputHarness granularity="fiscalMonth" fiscalYearStart={4} />,
    );
    await segment(month, "year").click();
    await page.keyboard.type("202604");
    expect(await segmentTexts(month)).toEqual(["2026", "04"]);
    expect(await lastChange(month)).toMatchObject({
      value: "FY2026-P04",
      text: "FY2026 P04",
      range: { start: "2025-07-01", end: "2025-08-01" },
      formatted: "FY2026 P04",
      segment: "period",
    });
    await month.unmount();

    const quarter = await mount(
      <PeriodInputHarness granularity="fiscalQuarter" fiscalYearStart={4} />,
    );
    await segment(quarter, "year").click();
    await page.keyboard.type("20261");
    expect(await lastChange(quarter)).toMatchObject({
      value: "FY2026-Q1",
      range: { start: "2025-04-01", end: "2025-07-01" },
    });
    await quarter.unmount();

    const year = await mount(
      <PeriodInputHarness
        granularity="fiscalYear"
        fiscalYearStart={4}
        fiscalYearNamedBy="start"
      />,
    );
    await segment(year, "year").click();
    await page.keyboard.type("2026");
    expect(await lastChange(year)).toMatchObject({
      value: "FY2026",
      range: { start: "2026-04-01", end: "2027-04-01" },
    });
  });

  test("ArrowUp starts an empty segment at today's fiscal period", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <PeriodInputHarness granularity="fiscalMonth" fiscalYearStart={4} />,
    );
    await segment(root, "year").click();

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");

    // 25 November 2026 is the eighth month of the year from April 2026.
    expect(await segmentTexts(root)).toEqual(["2027", "08"]);
    expect(await lastChange(root)).toMatchObject({
      value: "FY2027-P08",
      source: "step",
    });
  });

  test("t is this period, and +1 typed in the box is applied by Enter", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness granularity="quarter" />);
    await segment(root, "quarter").click();

    await page.keyboard.type("t");
    expect(await lastChange(root)).toMatchObject({ value: "2026-Q4" });

    await page.keyboard.type("+1");
    await page.keyboard.press("Enter");
    expect(await segmentTexts(root)).toEqual(["1", "2027"]);
    expect(await lastChange(root)).toMatchObject({ value: "2027-Q1" });
  });

  test("a paste is read whole", async ({ mount, page }) => {
    const root = await mount(<PeriodInputHarness granularity="quarter" />);
    await copyText(root, page, "Q3/26");
    await segment(root, "quarter").click();
    await page.keyboard.press("ControlOrMeta+v");

    expect(await segmentTexts(root)).toEqual(["3", "2026"]);
    expect(await lastChange(root)).toMatchObject({
      value: "2026-Q3",
      source: "paste",
    });
  });
});

test.describe("PeriodInput: value and states", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("min and max show their messages, and a step never leaves them", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <PeriodInputHarness granularity="quarter" min="2026-Q2" max="2026-Q3" />,
    );
    await segment(root, "quarter").click();
    await page.keyboard.type("12026");
    await page.keyboard.press("Enter");
    await expect(segment(root, "quarter")).toHaveAccessibleDescription(
      "Error: Enter Q2 2026 or later",
    );

    await segment(root, "quarter").click();
    await page.keyboard.type("4");
    await page.keyboard.press("Enter");
    await expect(segment(root, "quarter")).toHaveAccessibleDescription(
      "Error: Enter Q3 2026 or earlier",
    );

    await segment(root, "quarter").click();
    await page.keyboard.type("3");
    await segment(root, "quarter").click();
    await page.keyboard.press("ArrowUp");
    expect(await segmentTexts(root)).toEqual(["3", "2026"]);
  });

  test("incomplete text keeps the value and says so once committed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<PeriodInputHarness defaultValue="2026-11" />);
    await segment(root, "month").click();
    await page.keyboard.press("Delete");
    await page.keyboard.press("Enter");

    await expect(segment(root, "month")).toHaveAccessibleDescription(
      "Error: Complete the date",
    );
    expect(await lastChange(root)).toBeUndefined();
  });

  test("submits the period through its hidden input", async ({ mount }) => {
    const root = await mount(
      <PeriodInputHarness
        name="close"
        granularity="fiscalMonth"
        defaultValue="FY2026-P04"
      />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      '[["close","FY2026-P04"]]',
    );
  });

  test("display mode shows the period as text", async ({ mount, page }) => {
    const month = await mount(
      <PeriodInputHarness mode="display" defaultValue="2026-11" />,
    );
    await expect(month.locator(".gridkit-forms-display-value")).toHaveText(
      await monthText(page, "2026-11"),
    );
    await expect(month.getByRole("spinbutton")).toHaveCount(0);
    await month.unmount();

    const fiscal = await mount(
      <PeriodInputHarness
        mode="display"
        granularity="fiscalMonth"
        defaultValue="FY2026-P04"
      />,
    );
    await expect(fiscal.locator(".gridkit-forms-display-value")).toHaveText(
      "FY2026 P04",
    );
  });
});

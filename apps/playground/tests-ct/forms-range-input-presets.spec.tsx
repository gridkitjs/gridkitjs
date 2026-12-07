// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { commonDatePresets } from "@gridkitjs/forms-core";
import { expect, test } from "./support/coverage";
import DateRangeInputHarness from "./support/forms/DateRangeInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

/** 10:00 UTC on Wednesday 25 November 2026: today in Europe and America alike. */
const NOW = new Date("2026-11-25T10:00:00Z");

const LAST_7_DAYS = {
  kind: "last",
  unit: "day",
  count: 7,
  includeToday: true,
} as const;

const FISCAL_QUARTER = {
  id: "fy26q1",
  label: "FY26 Q1",
  value: { start: "2025-04-01", end: "2025-07-01" },
};

/** Every segment's text, the start's then the end's. */
async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

function presetList(page: Page): Locator {
  return page.getByRole("listbox", { name: "Presets" });
}

function preset(page: Page, name: string): Locator {
  return presetList(page).getByRole("option", { name, exact: true });
}

async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

test.describe("Range presets", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("a rule preset beside the calendar commits the rule, with the days it stands for", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness presets={commonDatePresets} />,
    );
    await root.getByRole("button", { name: "Choose dates" }).click();
    await expect(presetList(page).getByRole("option")).toHaveCount(8);

    await preset(page, "Last 7 days").click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    const rule = { kind: "relative", rule: LAST_7_DAYS };
    expect((await eventsOf(root, "onBeforeChange")).at(-1)).toMatchObject({
      value: rule,
      source: "preset",
      changedEnd: "both",
      rule: LAST_7_DAYS,
      resolved: { start: "2026-11-19", end: "2026-11-26" },
    });
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: rule,
      trigger: "preset",
    });
    await expect(root.locator(".gridkit-forms-range-rule")).toHaveText(
      "Last 7 days",
    );
    expect(await segmentTexts(root)).toEqual([
      "11",
      "19",
      "2026",
      "11",
      "25",
      "2026",
    ]);

    await root.getByRole("button", { name: "Choose dates" }).click();
    await expect(preset(page, "Last 7 days")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(preset(page, "Today")).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  test("a fixed preset commits its days as fixed ends", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness presets={[FISCAL_QUARTER]} />,
    );
    await root.getByRole("button", { name: "Choose dates" }).click();

    await preset(page, "FY26 Q1").click();

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2025-04-01", end: "2025-07-01" },
      trigger: "preset",
      rule: null,
    });
    await expect(root.locator(".gridkit-forms-range-rule")).toHaveCount(0);
  });

  test("without a calendar, a presets button opens the list, which the keys choose from", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness picker={false} presets={commonDatePresets} />,
    );
    await root.getByRole("button", { name: "Presets" }).click();
    await expect(preset(page, "Today")).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(presetList(page)).toHaveCount(0);
    await expect(root.getByRole("button", { name: "Presets" })).toBeFocused();
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: {
        kind: "relative",
        rule: { kind: "period", unit: "day", offset: -1 },
      },
      resolved: { start: "2026-11-24", end: "2026-11-25" },
    });
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:picker",
    );
  });

  test("a date-time range resolves a rule preset to the start of its days", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        timeZone="Europe/Berlin"
        presets={commonDatePresets}
      />,
    );
    await root.getByRole("button", { name: "Choose dates" }).click();

    await preset(page, "Last 7 days").click();

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { kind: "relative", rule: LAST_7_DAYS },
      resolved: { start: "2026-11-19T00:00", end: "2026-11-26T00:00" },
      trigger: "preset",
    });
  });

  test("a time range takes fixed presets from its presets button", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="time"
        locale="en-GB"
        presets={[
          {
            id: "business",
            label: "Business hours",
            value: { start: "09:00", end: "17:00", overnight: false },
          },
          {
            id: "night",
            label: "Night shift",
            value: { start: "22:00", end: "06:00", overnight: true },
          },
        ]}
        overnight
      />,
    );
    await root.getByRole("button", { name: "Presets" }).click();

    await preset(page, "Night shift").click();

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "22:00", end: "06:00", overnight: true },
      source: "preset",
      trigger: "preset",
    });
    await expect(root.locator(".gridkit-forms-range-next-day")).toHaveText(
      "+1",
    );
  });

  test("onBeforeChange can turn a rule into fixed days", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness fixRules presets={commonDatePresets} />,
    );
    await root.getByRole("button", { name: "Choose dates" }).click();

    await preset(page, "Last 7 days").click();

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "2026-11-19", end: "2026-11-26" },
      rule: null,
    });
    await expect(root.locator(".gridkit-forms-range-rule")).toHaveCount(0);
  });
});

test.describe("Relative ranges", () => {
  const RULE_VALUE = { kind: "relative", rule: LAST_7_DAYS };

  test("a rule shows its name and the days it stands for today", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: NOW });
    const root = await mount(
      <DateRangeInputHarness name="trip" defaultValue={RULE_VALUE} />,
    );

    await expect(root.locator(".gridkit-forms-range-rule")).toHaveText(
      "Last 7 days",
    );
    expect(await segmentTexts(root)).toEqual([
      "11",
      "19",
      "2026",
      "11",
      "25",
      "2026",
    ]);
    await expect(
      root.getByRole("spinbutton", { name: "Trip From month", exact: true }),
    ).toHaveAccessibleDescription(/Last 7 days/);

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["trip.start", "2026-11-19"],
        ["trip.end", "2026-11-26"],
        ["trip.rule", JSON.stringify(LAST_7_DAYS)],
      ]),
    );
  });

  test("the same rule a month on stands for new days", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-12-25T10:00:00Z") });
    const root = await mount(
      <DateRangeInputHarness defaultValue={RULE_VALUE} />,
    );

    await expect(root.locator(".gridkit-forms-range-rule")).toBeVisible();
    expect(await segmentTexts(root)).toEqual([
      "12",
      "19",
      "2026",
      "12",
      "25",
      "2026",
    ]);
  });

  test("typing in an end makes the rule fixed days", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: NOW });
    const root = await mount(
      <DateRangeInputHarness defaultValue={RULE_VALUE} />,
    );

    await root
      .getByRole("spinbutton", { name: "Trip To day", exact: true })
      .click();
    await page.keyboard.type("28");

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "2026-11-19", end: "2026-11-29" },
      changedEnd: "end",
      rule: null,
    });
    await expect(root.locator(".gridkit-forms-range-rule")).toHaveCount(0);
  });

  test("display mode writes the rule's name with its days", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: NOW });
    const root = await mount(
      <DateRangeInputHarness mode="display" defaultValue={RULE_VALUE} />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      /^Last 7 days \(Nov 19\s*–\s*25, 2026\)$/,
    );
  });
});

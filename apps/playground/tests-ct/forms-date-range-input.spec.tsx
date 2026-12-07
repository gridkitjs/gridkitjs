// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateRangeInputHarness from "./support/forms/DateRangeInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

/** 10:00 UTC on Wednesday 25 November 2026: today in Europe and America alike. */
const NOW = new Date("2026-11-25T10:00:00Z");

function segment(root: MountResult, end: "From" | "To", name: string): Locator {
  return root.getByRole("spinbutton", {
    name: `Trip ${end} ${name}`,
    exact: true,
  });
}

/** Every segment's text, the start's then the end's. */
async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

function popup(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose dates" });
}

function calendarButton(root: MountResult): Locator {
  return root.getByRole("button", { name: "Choose dates" });
}

/** A day of the month it belongs to, not its copy in a neighbour's grid. */
function day(page: Page, date: string): Locator {
  return popup(page).locator(
    `[data-gridkit-forms-date="${date}"]:not(.is-outside)`,
  );
}

async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test.describe("DateRangeInput: typing", () => {
  test("types both ends; the stored end is the day after the last shown; one commit on leaving", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11022026");
    await page.keyboard.press("Tab");
    await expect(segment(root, "To", "month")).toBeFocused();
    await page.keyboard.type("11092026");

    expect(await segmentTexts(root)).toEqual([
      "11",
      "02",
      "2026",
      "11",
      "09",
      "2026",
    ]);
    const changes = await eventsOf(root, "onChange");
    expect(changes.at(0)).toMatchObject({ changedEnd: "start" });
    expect(changes.at(-1)).toMatchObject({
      value: { start: "2026-11-02", end: "2026-11-10" },
      changedEnd: "end",
      bounds: "[)",
      startText: "11/02/2026",
      endText: "11/09/2026",
    });
    expect(await eventsOf(root, "onCommit")).toHaveLength(0);
    expect(await eventsOf(root, "onFocus")).toHaveLength(1);

    await root.getByRole("textbox", { name: "Next" }).click();

    const commits = await eventsOf(root, "onCommit");
    expect(commits).toHaveLength(1);
    expect(commits[0]).toMatchObject({
      value: { start: "2026-11-02", end: "2026-11-10" },
      changed: true,
      changedEnd: "both",
    });
    expect((await loggedEvents(root)).at(-1)?.name).toBe("onBlur");
  });

  test("leaves an end open", async ({ mount, page }) => {
    const root = await mount(<DateRangeInputHarness />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11022026");
    await page.keyboard.press("Enter");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-11-02", end: null },
      trigger: "enter",
      span: null,
    });
  });

  test("swaps a reversed range on leaving", async ({ mount, page }) => {
    const root = await mount(<DateRangeInputHarness />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11102026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("11052026");
    await root.getByRole("textbox", { name: "Next" }).click();

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-11-05", end: "2026-11-11" },
    });
    expect(await segmentTexts(root)).toEqual([
      "11",
      "05",
      "2026",
      "11",
      "10",
      "2026",
    ]);
  });

  test('refuses a reversed range with reversed="error", marking both ends', async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness reversed="error" />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11102026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("11052026");
    await page.keyboard.press("Enter");

    await expect(
      root.getByText("The end comes before the start"),
    ).toBeVisible();
    await expect(segment(root, "From", "day")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(segment(root, "To", "day")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  test("Escape puts back the last committed range", async ({ mount, page }) => {
    const root = await mount(
      <DateRangeInputHarness
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );

    await segment(root, "To", "day").click();
    await page.keyboard.type("20");
    await expect(segment(root, "To", "year")).toBeFocused();
    await page.keyboard.press("Escape");

    expect(await segmentTexts(root)).toEqual([
      "11",
      "02",
      "2026",
      "11",
      "09",
      "2026",
    ]);
    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "2026-11-02", end: "2026-11-10" },
      changedEnd: "both",
      source: "revert",
    });
  });

  test('bounds="[]" stores the end as shown', async ({ mount, page }) => {
    const root = await mount(<DateRangeInputHarness bounds="[]" />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11022026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("11092026");

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "2026-11-02", end: "2026-11-09" },
      bounds: "[]",
    });
  });

  test("submits each end under name.start and name.end, the end as stored", async ({
    mount,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        name="trip"
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["trip.start", "2026-11-02"],
        ["trip.end", "2026-11-10"],
      ]),
    );
  });
});

test.describe("DateRangeInput: messages", () => {
  test("shows the span after the end, and refuses one longer than maxSpan", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness showSpan maxSpan={{ days: 7 }} />,
    );

    await segment(root, "From", "month").click();
    await page.keyboard.type("11022026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("11092026");

    await expect(root.locator(".gridkit-forms-range-span")).toHaveText(
      "8 days",
    );
    await expect(segment(root, "To", "day")).toHaveAccessibleDescription(
      /8 days/,
    );

    await page.keyboard.press("Enter");
    await expect(
      root.getByText("The range must span no more than 7 days"),
    ).toBeVisible();
  });

  test("min bounds each end; only the end before it is marked", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness min="2026-11-05" />);

    await segment(root, "From", "month").click();
    await page.keyboard.type("11022026");
    await page.keyboard.press("Tab");
    await page.keyboard.type("11092026");
    await page.keyboard.press("Enter");

    await expect(segment(root, "From", "day")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(segment(root, "To", "day")).not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });
});

test.describe("DateRangeInput: the calendar", () => {
  test("two clicks choose a range, close the popup and return focus to the button", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness />);
    await calendarButton(root).click();
    await expect(day(page, "2026-11-25")).toBeFocused();

    await day(page, "2026-11-02").click();
    await day(page, "2026-11-06").click();

    await expect(popup(page)).toHaveCount(0);
    await expect(calendarButton(root)).toBeFocused();
    expect(await segmentTexts(root)).toEqual([
      "11",
      "02",
      "2026",
      "11",
      "06",
      "2026",
    ]);
    const commit = (await eventsOf(root, "onCommit")).at(-1);
    expect(commit).toMatchObject({
      value: { start: "2026-11-02", end: "2026-11-07" },
      source: "picker",
    });
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:picker",
    );
  });

  test("marks the value's days, the last shown day as the range's end", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );
    await calendarButton(root).click();

    await expect(day(page, "2026-11-02")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(day(page, "2026-11-09")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(day(page, "2026-11-10")).not.toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("Escape after the first click drops it; a second Escape closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness />);
    await segment(root, "From", "month").click();
    await page.keyboard.press("F4");
    await expect(day(page, "2026-11-25")).toBeFocused();

    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "From", "month")).toBeFocused();
    expect(await eventsOf(root, "onChange")).toHaveLength(0);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:escape",
    );
  });

  test("a press outside closes it and chooses nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateRangeInputHarness />);
    await calendarButton(root).click();
    await day(page, "2026-11-02").click();

    await root.getByRole("textbox", { name: "Before" }).click();

    await expect(popup(page)).toHaveCount(0);
    expect(await eventsOf(root, "onChange")).toHaveLength(0);
  });

  test("a disabled day is not chosen", async ({ mount, page }) => {
    const root = await mount(<DateRangeInputHarness disabledDays={[26]} />);
    await calendarButton(root).click();

    await day(page, "2026-11-26").click({ force: true });
    await day(page, "2026-11-26").click({ force: true });

    await expect(popup(page)).toBeVisible();
    expect(await eventsOf(root, "onChange")).toHaveLength(0);
  });
});

test.describe("DateRangeInput: states", () => {
  test("display mode writes the range as shown, and an open end", async ({
    mount,
  }) => {
    const both = await mount(
      <DateRangeInputHarness
        mode="display"
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );
    await expect(both.locator(".gridkit-forms-display-value")).toHaveText(
      /Nov 2\s*–\s*9, 2026/,
    );
    await both.unmount();

    const from = await mount(
      <DateRangeInputHarness
        mode="display"
        defaultValue={{ start: "2026-11-02", end: null }}
      />,
    );
    await expect(from.locator(".gridkit-forms-display-value")).toHaveText(
      "from Nov 2, 2026",
    );
  });

  test("read-only ends take no typing and open no popup", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        readOnly
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );

    await segment(root, "From", "day").click();
    await page.keyboard.type("05");

    expect(await segmentTexts(root)).toEqual([
      "11",
      "02",
      "2026",
      "11",
      "09",
      "2026",
    ]);
    expect(await eventsOf(root, "onChange")).toHaveLength(0);
  });

  test("disabled ends cannot be focused, and submit nothing", async ({
    mount,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        disabled
        name="trip"
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );

    await expect(segment(root, "From", "day")).toBeDisabled();
    await expect(calendarButton(root)).toBeDisabled();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("[]");
  });

  test("is a group named by the field's label; the clear button empties it", async ({
    mount,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        clearable
        defaultValue={{ start: "2026-11-02", end: "2026-11-10" }}
      />,
    );

    await expect(root.getByRole("group", { name: "Trip" })).toBeVisible();
    await root.getByRole("button", { name: "Clear", exact: true }).click();

    expect(await segmentTexts(root)).toEqual(["", "", "", "", "", ""]);
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: null,
    });
  });
});

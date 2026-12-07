// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateRangeInputHarness from "./support/forms/DateRangeInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

// Berlin moves its clocks on 29 March and 25 October 2026.
test.use({ timezoneId: "Europe/Berlin" });

const HOUR = 3_600_000;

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

function day(page: Page, date: string): Locator {
  return popup(page).locator(
    `[data-gridkit-forms-date="${date}"]:not(.is-outside)`,
  );
}

/** Opens the calendar and picks `first` to `last`. */
async function pickDays(
  root: MountResult,
  page: Page,
  first: string,
  last: string,
): Promise<void> {
  await root.getByRole("button", { name: "Choose dates" }).click();
  await day(page, first).click();
  await day(page, last).click();
  await expect(popup(page)).toHaveCount(0);
}

async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

test.describe("DateTimeRangeInput: days picked across a clock change", () => {
  test("29 March picked alone spans 23 hours, as moments", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-03-10T10:00:00Z") });
    const root = await mount(
      <DateRangeInputHarness input="instant" showSpan />,
    );

    await pickDays(root, page, "2026-03-29", "2026-03-29");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: {
        start: "2026-03-28T23:00:00.000Z",
        end: "2026-03-29T22:00:00.000Z",
      },
      span: 23 * HOUR,
      source: "picker",
    });
    await expect(root.locator(".gridkit-forms-range-span")).toHaveText("23 hr");
    expect(await segmentTexts(root)).toEqual([
      "03",
      "29",
      "2026",
      "12",
      "00",
      "AM",
      "03",
      "30",
      "2026",
      "12",
      "00",
      "AM",
    ]);
  });

  test("25 October picked alone spans 25 hours, as wall clocks", async ({
    mount,
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-10-10T10:00:00Z") });
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        timeZone="Europe/Berlin"
        showSpan
      />,
    );

    await pickDays(root, page, "2026-10-25", "2026-10-25");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-10-25T00:00", end: "2026-10-26T00:00" },
      span: 25 * HOUR,
    });
    await expect(root.locator(".gridkit-forms-range-span")).toHaveText("25 hr");
  });

  test("the calendar marks the days a value's wall clocks cover", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        defaultValue={{ start: "2026-11-02T00:00", end: "2026-11-05T00:00" }}
      />,
    );
    await root.getByRole("button", { name: "Choose dates" }).click();

    await expect(day(page, "2026-11-04")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(day(page, "2026-11-05")).not.toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

test.describe("DateTimeRangeInput: default times", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date("2026-11-25T10:00:00Z") });
  });

  test("picked days start and end at defaultTimes", async ({ mount, page }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        defaultTimes={{ start: "09:00", end: "17:00" }}
      />,
    );

    await pickDays(root, page, "2026-11-02", "2026-11-06");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-11-02T09:00", end: "2026-11-07T17:00" },
    });
  });

  test("a typed time is kept; a date typed with its time empty takes the default", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        defaultTimes={{ start: "09:00", end: "17:00" }}
      />,
    );

    await segment(root, "From", "month").click();
    await page.keyboard.type("110220260830a");
    await segment(root, "To", "month").click();
    await page.keyboard.type("11062026");
    await page.keyboard.press("Enter");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-11-02T08:30", end: "2026-11-06T17:00" },
      trigger: "enter",
    });
  });

  test("an instant range submits each end as a moment", async ({ mount }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="instant"
        name="stay"
        defaultValue={{
          start: "2026-11-01T23:00:00Z",
          end: "2026-11-06T23:00:00Z",
        }}
      />,
    );

    await expect(segment(root, "From", "month")).toHaveValue("11");
    expect(await segmentTexts(root)).toEqual([
      "11",
      "02",
      "2026",
      "12",
      "00",
      "AM",
      "11",
      "07",
      "2026",
      "12",
      "00",
      "AM",
    ]);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["stay.start", "2026-11-01T23:00:00Z"],
        ["stay.end", "2026-11-06T23:00:00Z"],
      ]),
    );
  });
});

test.describe("DateTimeRangeInput: an inclusive end", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date("2026-11-25T10:00:00Z") });
  });

  test("onBeforeChange rewrites a midnight end, and onChange and the end show the rewrite", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="dateTime" inclusiveEnd />,
    );

    await pickDays(root, page, "2026-11-02", "2026-11-06");

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "2026-11-02T00:00", end: "2026-11-06T23:59" },
    });
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "2026-11-02T00:00", end: "2026-11-06T23:59" },
    });
    expect((await segmentTexts(root)).slice(6)).toEqual([
      "11",
      "06",
      "2026",
      "11",
      "59",
      "PM",
    ]);
  });
});

test.describe("DateTimeRangeInput: states", () => {
  test("display mode writes both ends with their times", async ({ mount }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        mode="display"
        defaultValue={{ start: "2026-11-02T09:00", end: "2026-11-06T17:00" }}
      />,
    );

    const text = root.locator(".gridkit-forms-display-value");
    await expect(text).toContainText("Nov 2, 2026");
    await expect(text).toContainText("Nov 6, 2026");
    await expect(text).toContainText("9:00");
    await expect(text).toContainText("5:00");
  });
});

test.describe("DateTimeRangeInput: a narrow box", () => {
  for (const width of [420, 340]) {
    test(`cuts no segment off at ${String(width)}px`, async ({ mount }) => {
      const root = await mount(
        <DateRangeInputHarness
          input="dateTime"
          width={width}
          showSpan
          clearable
          defaultValue={{ start: "2026-11-02T09:00", end: "2026-11-06T17:00" }}
        />,
      );

      // A segment is cut off where it reaches past its segments or the box.
      const clipped = await root
        .locator("input[data-gridkit-forms-segment]")
        .evaluateAll((inputs) =>
          inputs.flatMap((input) => {
            const rect = input.getBoundingClientRect();
            const outside = [
              input.closest(".gridkit-forms-segments"),
              input.closest(".gridkit-forms-range-control"),
            ].some((outer) => {
              const bounds = outer?.getBoundingClientRect();
              return (
                bounds === undefined ||
                rect.left < bounds.left - 0.5 ||
                rect.right > bounds.right + 0.5 ||
                rect.top < bounds.top - 0.5 ||
                rect.bottom > bounds.bottom + 0.5
              );
            });
            return outside ? [input.id] : [];
          }),
        );
      expect(clipped).toEqual([]);
    });
  }

  test("puts the end on a line of its own where both ends do not fit", async ({
    mount,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="dateTime"
        width={340}
        defaultValue={{ start: "2026-11-02T09:00", end: "2026-11-06T17:00" }}
      />,
    );

    const top = (locator: Locator) =>
      locator.evaluate((element) => element.getBoundingClientRect().top);
    expect(await top(segment(root, "To", "month"))).toBeGreaterThan(
      await top(segment(root, "From", "month")),
    );
  });
});

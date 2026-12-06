// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateInputHarness from "./support/forms/DateInputHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

/** 10:07 UTC on Wednesday 25 November 2026. */
const NOW = new Date("2026-11-25T10:07:00Z");

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", { name: `Due ${name}`, exact: true });
}

function popup(page: Page, name: string): Locator {
  return page.getByRole("dialog", { name });
}

/** The listbox of the column named `name` ("hour", "minute", "AM/PM") in the open popup. */
function column(page: Page, name: string): Locator {
  return page.getByRole("listbox", { name, exact: true });
}

/**
 * An option of a column: a number by the value it sets, since engines
 * differ on padding an hour ("9", "09"); a day period by its text.
 */
function option(page: Page, columnName: string, key: number | string): Locator {
  return typeof key === "number"
    ? column(page, columnName).locator(
        `[role="option"][data-gridkit-forms-time-value="${String(key)}"]`,
      )
    : column(page, columnName).getByRole("option", { name: key, exact: true });
}

async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

async function changes(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onChange")
    .map((event) => event.value);
}

async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) => event.name);
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/** The locale's day-period text, as the browser writes it. */
function dayPeriod(page: Page, hour: number): Promise<string> {
  return page.evaluate(
    (at) =>
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h12",
        timeZone: "UTC",
      })
        .formatToParts(new Date(Date.UTC(2026, 0, 1, at)))
        .find((part) => part.type === "dayPeriod")?.value ?? "",
    hour,
  );
}

const PICKED = [
  "onBeforeChange picker",
  "onChange picker",
  "onValidate picker",
  "onBeforeCommit picker picker",
  "onCommit picker picker",
];

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test.describe("TimeInput: the time columns", () => {
  test("the clock button opens them, focused on the hour, and reports the button", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" hourCycle="h12" defaultValue="15:05" />,
    );
    const button = root.getByRole("button", { name: "Choose time" });
    await expect(button).toHaveAttribute("aria-haspopup", "dialog");

    await button.click();

    await expect(popup(page, "Choose time")).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(option(page, "hour", 3)).toBeFocused();
    await expect(option(page, "hour", 3)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(option(page, "minute", 5)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      option(page, "AM/PM", await dayPeriod(page, 15)),
    ).toHaveAttribute("aria-selected", "true");
    await expect(root.getByTestId("open-changes")).toHaveText("true:button");
  });

  test("each column scrolls up and down only, with room kept for its scrollbar", async ({
    mount,
    page,
  }) => {
    // Headless browsers draw no scrollbar that takes room, so the bar a
    // squeezed column would show cannot be measured here; its styles can.
    const root = await mount(
      <DateInputHarness input="time" hourCycle="h12" defaultValue="15:05" />,
    );
    await root.getByRole("button", { name: "Choose time" }).click();

    const styles = await popup(page, "Choose time").evaluate((panel) =>
      [...panel.querySelectorAll(".gridkit-forms-time-column")].map(
        (element) => {
          const style = getComputedStyle(element);
          return `${style.overflowX} ${style.overflowY} ${style.scrollbarGutter}`;
        },
      ),
    );

    expect(styles.length).toBeGreaterThan(1);
    for (const style of styles) {
      expect(style).toBe("hidden auto stable");
    }
  });

  test("F4 in a segment focuses that segment's column", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await segment(root, "minute").click();

    await page.keyboard.press("F4");

    await expect(option(page, "minute", 30)).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText("true:keyboard");
  });

  test("a click sets that part at once, with the picker's events, and stays open", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await clearEvents(root);
    await root.getByRole("button", { name: "Choose time" }).click();

    await option(page, "hour", 14).click();

    await expect(popup(page, "Choose time")).toBeVisible();
    await expect(eventItems(root)).toHaveText(PICKED);
    expect(await changes(root)).toEqual(["14:30"]);
    expect(await segmentTexts(root)).toEqual(["14", "30"]);
    await expect(option(page, "hour", 14)).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("an empty field is filled with the mouse alone", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness input="time" hourCycle="h12" />);
    await root.getByRole("button", { name: "Choose time" }).click();

    await option(page, "hour", 9).click();
    await option(page, "minute", 45).click();
    await option(page, "AM/PM", await dayPeriod(page, 15)).click();

    expect(await changes(root)).toEqual(["09:00", "09:45", "21:45"]);
    await root.getByText("Outside").click();
    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:outside",
    );
  });

  test("the arrows, Home, End and PageDown choose in a column; ArrowRight moves on", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await segment(root, "hour").click();
    await page.keyboard.press("F4");
    await expect(option(page, "hour", 9)).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(option(page, "hour", 10)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(option(page, "hour", 8)).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect(option(page, "hour", 13)).toBeFocused();
    await page.keyboard.press("End");
    await expect(option(page, "hour", 23)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(option(page, "hour", 0)).toBeFocused();

    expect(await changes(root)).toEqual([
      "10:30",
      "09:30",
      "08:30",
      "13:30",
      "23:30",
      "00:30",
    ]);

    await page.keyboard.press("ArrowRight");
    await expect(option(page, "minute", 30)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    expect((await changes(root)).at(-1)).toBe("00:31");
  });

  test("Enter closes them and returns focus to the segment", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await segment(root, "minute").click();
    await page.keyboard.press("F4");
    await page.keyboard.press("ArrowDown");

    await page.keyboard.press("Enter");

    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(segment(root, "minute")).toBeFocused();
    expect(await changes(root)).toEqual(["09:31"]);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:picker",
    );
  });

  test("Escape closes them, returns focus and commits nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await segment(root, "hour").click();
    await clearEvents(root);
    await page.keyboard.press("Alt+ArrowDown");
    await expect(option(page, "hour", 9)).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(segment(root, "hour")).toBeFocused();
    expect(await eventNames(root)).toEqual([]);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:escape",
    );
  });

  test("opened by the button, Enter, Escape and Now return focus to the button", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    const button = root.getByRole("button", { name: "Choose time" });

    await button.click();
    await expect(option(page, "hour", 9)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(button).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(option(page, "hour", 9)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(button).toBeFocused();

    await button.click();
    await popup(page, "Choose time")
      .getByRole("button", { name: "Now" })
      .click();
    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:picker true:button false:escape true:button false:picker",
    );
  });

  test("Tab out of the last stop goes on to the button; Shift+Tab out of the first back to the segment", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    await segment(root, "hour").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await page.keyboard.press("Tab");
    await expect(option(page, "minute", 30)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      popup(page, "Choose time").getByRole("button", { name: "Now" }),
    ).toBeFocused();

    await page.keyboard.press("Tab");

    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(
      root.getByRole("button", { name: "Choose time" }),
    ).toBeFocused();
    expect(await eventNames(root)).not.toContain("onBlur");

    await page.keyboard.press("F4");
    await expect(popup(page, "Choose time")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(option(page, "hour", 9)).toBeFocused();
    await page.keyboard.press("Shift+Tab");

    await expect(popup(page, "Choose time")).toHaveCount(0);
    await expect(segment(root, "hour")).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:blur true:button false:blur",
    );
  });

  test("Now picks the time it is, down to the step, and closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" minuteStep={5} />,
    );
    await root.getByRole("button", { name: "Choose time" }).click();

    await popup(page, "Choose time")
      .getByRole("button", { name: "Now" })
      .click();

    await expect(popup(page, "Choose time")).toHaveCount(0);
    const expected = await page.evaluate(() => {
      const now = new Date();
      const pad = (value: number) => String(value).padStart(2, "0");
      return `${pad(now.getHours())}:${pad(Math.floor(now.getMinutes() / 5) * 5)}`;
    });
    expect(await changes(root)).toEqual([expected]);
  });

  test("minutes come every minuteStep, and times outside min and max are disabled", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="time"
        locale="de-DE"
        min="09:00"
        max="17:00"
        minuteStep={15}
        defaultValue="17:00"
      />,
    );
    await root.getByRole("button", { name: "Choose time" }).click();

    await expect(column(page, "minute").getByRole("option")).toHaveText([
      "00",
      "15",
      "30",
      "45",
    ]);
    await expect(option(page, "hour", 8)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(option(page, "minute", 15)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await option(page, "hour", 8).click({ force: true });
    expect(await changes(root)).toEqual([]);

    await option(page, "hour", 12).click();
    await expect(option(page, "minute", 15)).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  test("seconds get their own column", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness
        input="time"
        locale="de-DE"
        precision="second"
        defaultValue="09:30:15"
      />,
    );
    await root.getByRole("button", { name: "Choose time" }).click();

    await option(page, "second", 40).click();

    expect(await changes(root)).toEqual(["09:30:40"]);
  });

  test("the popup follows the field's direction", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" dir="rtl" />,
    );
    await root.getByRole("button", { name: "Choose time" }).click();

    await expect(popup(page, "Choose time")).toHaveAttribute("dir", "rtl");
  });

  test("picker={false} draws no button and F4 opens nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness input="time" picker={false} />);
    await expect(root.getByRole("button", { name: "Choose time" })).toHaveCount(
      0,
    );
    await segment(root, "hour").click();
    await page.keyboard.press("F4");
    await expect(popup(page, "Choose time")).toHaveCount(0);
  });
});

test.describe("DateTimeInput: the calendar and time columns", () => {
  test("the button opens a calendar and time columns, focused on the day", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" locale="de-DE" />,
    );
    await root.getByRole("button", { name: "Choose date and time" }).click();

    const picker = popup(page, "Choose date and time");
    await expect(picker).toBeVisible();
    await expect(
      picker.locator('[data-gridkit-forms-date="2026-11-25"]:not(.is-outside)'),
    ).toBeFocused();
    await expect(column(page, "hour")).toBeVisible();
    await expect(root.getByTestId("open-changes")).toHaveText("true:button");
  });

  test("a day keeps the popup open for the time, which Done then closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" locale="de-DE" defaultTime="09:00" />,
    );
    await segment(root, "day").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    const picker = popup(page, "Choose date and time");

    await picker
      .locator('[data-gridkit-forms-date="2026-11-27"]:not(.is-outside)')
      .click();
    await expect(picker).toBeVisible();
    await option(page, "hour", 14).click();
    await option(page, "minute", 45).click();
    await picker.getByRole("button", { name: "Done" }).click();

    await expect(picker).toHaveCount(0);
    expect(await changes(root)).toEqual([
      "2026-11-27T09:00",
      "2026-11-27T14:00",
      "2026-11-27T14:45",
    ]);
    await expect(segment(root, "day")).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:picker",
    );
    expect(await eventNames(root)).not.toContain("onBlur");
  });

  test("Enter on a day chooses it and moves on to the hours, keeping the popup open", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="dateTime"
        locale="de-DE"
        defaultValue="2026-11-20T15:05"
      />,
    );
    await segment(root, "day").click();
    await page.keyboard.press("F4");

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");

    await expect(popup(page, "Choose date and time")).toBeVisible();
    await expect(option(page, "hour", 15)).toBeFocused();
    expect(await changes(root)).toEqual(["2026-11-21T15:05"]);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(popup(page, "Choose date and time")).toHaveCount(0);
    await expect(segment(root, "day")).toBeFocused();
    expect(await changes(root)).toEqual([
      "2026-11-21T15:05",
      "2026-11-21T16:05",
    ]);
  });

  test("Enter on the day already chosen moves on to the hours too", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="dateTime"
        locale="de-DE"
        defaultValue="2026-11-20T15:05"
      />,
    );
    await root.getByRole("button", { name: "Choose date and time" }).click();
    await expect(
      popup(page, "Choose date and time").locator(
        '[data-gridkit-forms-date="2026-11-20"]:not(.is-outside)',
      ),
    ).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(option(page, "hour", 15)).toBeFocused();
    expect(await changes(root)).toEqual([]);
  });

  test("F4 in a time segment focuses its column", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness
        input="dateTime"
        locale="de-DE"
        defaultValue="2026-11-20T15:05"
      />,
    );
    await segment(root, "hour").click();

    await page.keyboard.press("F4");

    await expect(option(page, "hour", 15)).toBeFocused();
  });

  test("times before min on min's day are disabled, and a day brings its time within them", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="dateTime"
        locale="de-DE"
        min="2026-11-25T09:00"
        defaultValue="2026-11-26T08:00"
      />,
    );
    await root.getByRole("button", { name: "Choose date and time" }).click();
    await expect(option(page, "hour", 8)).not.toHaveAttribute("aria-disabled");

    await popup(page, "Choose date and time")
      .locator('[data-gridkit-forms-date="2026-11-25"]:not(.is-outside)')
      .click();

    expect(await changes(root)).toEqual(["2026-11-25T09:00"]);
    await expect(option(page, "hour", 8)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("an instant is picked as the wall clock in its zone", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="instant"
        locale="de-DE"
        timeZone="Europe/Berlin"
        defaultValue="2026-11-20T14:05:00.000Z"
      />,
    );
    await root.getByRole("button", { name: "Choose date and time" }).click();
    await expect(option(page, "hour", 15)).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await option(page, "hour", 10).click();

    expect(await changes(root)).toEqual(["2026-11-20T09:05:00.000Z"]);
  });

  test("Escape closes it and commits nothing", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" locale="de-DE" />,
    );
    await segment(root, "day").click();
    await clearEvents(root);
    await page.keyboard.press("F4");

    await page.keyboard.press("Escape");

    await expect(popup(page, "Choose date and time")).toHaveCount(0);
    await expect(segment(root, "day")).toBeFocused();
    expect(await eventNames(root)).toEqual([]);
  });

  test("picker={false} draws no button", async ({ mount }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" picker={false} />,
    );
    await expect(segment(root, "day")).toBeVisible();
    await expect(
      root.getByRole("button", { name: "Choose date and time" }),
    ).toHaveCount(0);
  });
});

test.describe("The time columns on touch @touch", () => {
  test("a tap on the button opens them and a tap on an option sets it", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" defaultValue="09:30" />,
    );
    const button = await root
      .getByRole("button", { name: "Choose time" })
      .boundingBox();
    if (button === null) throw new Error("no clock button");
    await page.touchscreen.tap(
      button.x + button.width / 2,
      button.y + button.height / 2,
    );
    await expect(popup(page, "Choose time")).toBeVisible();

    const target = option(page, "hour", 10);
    const box = await target.boundingBox();
    if (box === null) throw new Error("no option");
    expect(box.height).toBeGreaterThanOrEqual(44);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

    await expect(popup(page, "Choose time")).toBeVisible();
    expect(await segmentTexts(root)).toEqual(["10", "30"]);
  });
});

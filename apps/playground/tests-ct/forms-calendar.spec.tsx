// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import CalendarHarness from "./support/forms/CalendarHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

/** 10:00 UTC on Wednesday 25 November 2026: today in Europe and America alike. */
const NOW = new Date("2026-11-25T10:00:00Z");

/** The day cell of `date` in its own month. */
function day(root: MountResult, date: string): Locator {
  return root.locator(`[data-gridkit-forms-date="${date}"]:not(.is-outside)`);
}

/** The date of the day that has focus. */
function focusedDate(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      document.activeElement?.getAttribute("data-gridkit-forms-date") ?? null,
  );
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/** The text `Intl` writes in the browser for `options`, on the day `date`. */
function intl(
  page: Page,
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Promise<string> {
  return page.evaluate(
    ([day, tag, format]) =>
      new Intl.DateTimeFormat(tag, { ...format, timeZone: "UTC" }).format(
        new Date(`${day}T00:00:00Z`),
      ),
    [date, locale, options] as const,
  );
}

test.describe("Calendar: keyboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("every key of the APG grid moves focus", async ({ mount, page }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-14" />);
    await root.getByRole("textbox", { name: "Before" }).focus();
    // Tab passes the previous month button, the title and the next month button.
    for (let press = 0; press < 4; press += 1) {
      await page.keyboard.press("Tab");
    }
    expect(await focusedDate(page)).toBe("2026-03-14");

    const steps: readonly (readonly [string, string])[] = [
      ["ArrowRight", "2026-03-15"],
      ["ArrowLeft", "2026-03-14"],
      ["ArrowDown", "2026-03-21"],
      ["ArrowUp", "2026-03-14"],
      ["Home", "2026-03-08"],
      ["End", "2026-03-14"],
      ["PageDown", "2026-04-14"],
      ["PageUp", "2026-03-14"],
      ["Shift+PageDown", "2027-03-14"],
      ["Shift+PageUp", "2026-03-14"],
    ];
    for (const [key, expected] of steps) {
      await page.keyboard.press(key);
      expect([key, await focusedDate(page)]).toEqual([key, expected]);
    }
    await expect(root.getByRole("grid")).toHaveAccessibleName(
      await intl(page, "2026-03-01", "en-US", {
        month: "long",
        year: "numeric",
      }),
    );
  });

  test("a key into another month shows it and tells onMonthChange", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-31" />);
    await day(root, "2026-03-31").focus();
    await clearEvents(root);

    await page.keyboard.press("ArrowRight");

    expect(await focusedDate(page)).toBe("2026-04-01");
    expect(await loggedEvents(root)).toEqual([
      expect.objectContaining({ name: "onMonthChange", value: "2026-04" }),
    ]);
  });

  test("Enter and Space choose the focused day and commit it as a pick", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" name="due" />,
    );
    await day(root, "2026-03-14").focus();
    await clearEvents(root);

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");

    await expect(eventItems(root)).toHaveText([
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
    ]);
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({
      value: "2026-03-15",
      previousValue: "2026-03-14",
      text: "03/15/2026",
      formatted: await intl(page, "2026-03-15", "en-US", {
        dateStyle: "medium",
      }),
      segment: null,
    });
    await expect(day(root, "2026-03-15")).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press(" ");
    await expect(day(root, "2026-03-16")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["due","2026-03-16"]]',
    );
  });

  test("right to left, ArrowLeft goes to the next day", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" dir="rtl" locale="he-IL" />,
    );
    await day(root, "2026-03-14").focus();

    await page.keyboard.press("ArrowLeft");

    expect(await focusedDate(page)).toBe("2026-03-15");
  });

  test("focus, then leaving, fire onFocus and onBlur once for the whole calendar", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-14" />);
    await root.getByRole("textbox", { name: "Before" }).focus();
    for (let press = 0; press < 5; press += 1) {
      await page.keyboard.press("Tab");
    }
    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    expect((await loggedEvents(root)).map((event) => event.name)).toEqual([
      "onFocus",
      "onBlur",
    ]);
  });
});

test.describe("Calendar: pointer and buttons", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("a click chooses a day, and marks today", async ({ mount }) => {
    const root = await mount(<CalendarHarness />);

    await expect(day(root, "2026-11-25")).toHaveAttribute(
      "aria-current",
      "date",
    );
    await day(root, "2026-11-10").click();

    await expect(day(root, "2026-11-10")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(day(root, "2026-11-10")).toBeFocused();
    expect(
      (await loggedEvents(root)).find((event) => event.name === "onCommit"),
    ).toMatchObject({ value: "2026-11-10", trigger: "picker" });
  });

  test("the chosen day is filled with the selection colours, in normal weight", async ({
    mount,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-11-10" />);

    const look = await day(root, "2026-11-10").evaluate((cell) => {
      const style = getComputedStyle(cell);
      const probe = document.createElement("span");
      cell.append(probe);
      probe.style.color = "var(--gridkit-forms-calendar-selected-bg)";
      const fill = getComputedStyle(probe).color;
      probe.remove();
      return {
        background: style.backgroundColor,
        fill,
        weight: style.fontWeight,
      };
    });

    expect(look.background).toBe(look.fill);
    expect(look.background).not.toBe("rgba(0, 0, 0, 0)");
    expect(look.weight).toBe("400");
  });

  test("the month buttons page, and the app's month is followed", async ({
    mount,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" controlledMonth="2026-03" />,
    );

    await root.getByRole("button", { name: "Next month" }).click();
    await expect(day(root, "2026-04-14")).toHaveAttribute("tabindex", "0");
    await root.getByRole("button", { name: "Previous month" }).click();
    await root.getByRole("button", { name: "Previous month" }).click();
    await expect(day(root, "2026-02-14")).toHaveAttribute("tabindex", "0");
    await root.getByRole("button", { name: "Show June" }).click();
    await expect(day(root, "2026-06-14")).toHaveAttribute("tabindex", "0");

    expect(
      (await loggedEvents(root))
        .filter((event) => event.name === "onMonthChange")
        .map((event) => event.value),
    ).toEqual(["2026-04", "2026-03", "2026-02"]);
  });

  test("a disabled day takes focus but cannot be chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" disabledDays={[15]} />,
    );

    // Playwright will not click an element marked aria-disabled.
    await day(root, "2026-03-15").click({ force: true });
    await page.keyboard.press("Enter");

    await expect(day(root, "2026-03-15")).toBeFocused();
    await expect(day(root, "2026-03-15")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(day(root, "2026-03-15")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(
      (await loggedEvents(root)).filter((event) => event.name === "onChange"),
    ).toEqual([]);
  });

  test("min and max at a month's edge disable the month buttons and stop the keys", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness
        defaultValue="2026-03-02"
        min="2026-03-01"
        max="2026-04-30"
      />,
    );
    await expect(
      root.getByRole("button", { name: "Previous month" }),
    ).toBeDisabled();
    await day(root, "2026-03-02").focus();

    await page.keyboard.press("PageUp");
    expect(await focusedDate(page)).toBe("2026-03-01");

    await root.getByRole("button", { name: "Next month" }).click();
    // The next month button disables at the last month, so focus goes to the day.
    expect(await focusedDate(page)).toBe("2026-04-01");
    await expect(
      root.getByRole("button", { name: "Next month" }),
    ).toBeDisabled();
    await expect(
      root.locator('[data-gridkit-forms-date="2026-05-01"]'),
    ).toHaveClass(/is-outside.*is-disabled/);
    await page.keyboard.press("Shift+PageDown");
    expect(await focusedDate(page)).toBe("2026-04-30");
  });

  test("navigation stops at February of the year 1 and November of 9999", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="9999-11-14" />);
    await expect(
      root.getByRole("button", { name: "Next month" }),
    ).toBeDisabled();
    await day(root, "9999-11-14").focus();
    await page.keyboard.press("PageDown");
    expect(await focusedDate(page)).toBe("9999-11-30");
  });

  test("readOnly days take focus but are not chosen; disabled ones take none", async ({
    mount,
    page,
  }) => {
    const readOnly = await mount(
      <CalendarHarness defaultValue="2026-03-14" readOnly />,
    );
    await day(readOnly, "2026-03-10").click();
    await page.keyboard.press("Enter");
    await expect(day(readOnly, "2026-03-10")).toBeFocused();
    await expect(day(readOnly, "2026-03-14")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await readOnly.unmount();

    const disabled = await mount(
      <CalendarHarness defaultValue="2026-03-14" disabled />,
    );
    await expect(disabled.locator("[role=gridcell][tabindex]")).toHaveCount(0);
    await expect(
      disabled.getByRole("button", { name: "Next month" }),
    ).toBeDisabled();
  });

  test("display mode shows the value as text", async ({ mount, page }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" mode="display" />,
    );
    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      await intl(page, "2026-03-14", "en-US", { dateStyle: "medium" }),
    );
    await expect(root.getByRole("grid")).toHaveCount(0);
  });
});

test.describe("Calendar: weeks", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("en-US starts on Sunday and numbers weeks simply", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" weekNumbers />,
    );
    const headers = root.locator(".gridkit-forms-calendar-weekday");
    await expect(headers.first()).toHaveAttribute(
      "abbr",
      await intl(page, "2026-03-08", "en-US", { weekday: "long" }),
    );
    await expect(root.locator("tbody th")).toHaveText([
      "10",
      "11",
      "12",
      "13",
      "14",
      "15",
    ]);
    await expect(root.locator("tbody th").first()).toHaveAttribute(
      "aria-label",
      "Week 10",
    );
  });

  test("de-DE starts on Monday and numbers weeks the ISO way", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" weekNumbers locale="de-DE" />,
    );
    await expect(
      root.locator(".gridkit-forms-calendar-weekday").first(),
    ).toHaveAttribute(
      "abbr",
      await intl(page, "2026-03-09", "de-DE", { weekday: "long" }),
    );
    await expect(root.locator("tbody th")).toHaveText([
      "9",
      "10",
      "11",
      "12",
      "13",
      "14",
    ]);
    await expect(root.locator("tbody td").first()).toHaveAttribute(
      "data-gridkit-forms-date",
      "2026-02-23",
    );
  });

  test("firstDayOfWeek overrides the locale's", async ({ mount }) => {
    const root = await mount(
      <CalendarHarness defaultValue="2026-03-14" firstDayOfWeek={6} />,
    );
    await expect(root.locator("tbody td").first()).toHaveAttribute(
      "data-gridkit-forms-date",
      "2026-02-28",
    );
  });
});

test.describe("Calendar: month and year view", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("the title opens months and years; a month chosen goes back to the days", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-14" />);
    const title = await intl(page, "2026-03-01", "en-US", {
      month: "long",
      year: "numeric",
    });

    await root.getByRole("button", { name: title }).click();

    await expect(
      root.getByRole("button", { name: "March", exact: true }),
    ).toBeFocused();
    await expect(root.getByRole("grid")).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(root.getByRole("button", { name: "June" })).toBeFocused();
    await root.getByRole("button", { name: "2030", exact: true }).click();
    await expect(
      root.getByRole("button", { name: "2030", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await root.getByRole("button", { name: "February" }).click();

    expect(await focusedDate(page)).toBe("2030-02-14");
    expect(
      (await loggedEvents(root)).filter(
        (event) => event.name === "onMonthChange",
      ),
    ).toEqual([expect.objectContaining({ value: "2030-02" })]);
  });

  test("Escape goes back to the days unchanged", async ({ mount, page }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-14" />);
    await root.locator(".gridkit-forms-calendar-title").click();
    await expect(root.locator(".gridkit-forms-calendar-months")).toBeVisible();

    await page.keyboard.press("Escape");

    expect(await focusedDate(page)).toBe("2026-03-14");
    await expect(root.locator(".gridkit-forms-calendar-months")).toHaveCount(0);
  });

  test("months outside min and max are disabled", async ({ mount }) => {
    const root = await mount(
      <CalendarHarness
        defaultValue="2026-03-14"
        min="2026-03-01"
        max="2026-05-31"
      />,
    );
    await root.locator(".gridkit-forms-calendar-title").click();
    await expect(root.getByRole("button", { name: "February" })).toBeDisabled();
    await expect(root.getByRole("button", { name: "May" })).toBeEnabled();
    await expect(root.getByRole("button", { name: "June" })).toBeDisabled();
    await expect(root.locator(".gridkit-forms-calendar-year")).toHaveText([
      "2026",
    ]);
  });
});

test.describe("Calendar: touch", { tag: "@touch" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("a tap chooses a day, and the month buttons change month", async ({
    mount,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-03-14" />);

    await root.getByRole("button", { name: "Next month" }).tap();
    await day(root, "2026-04-20").tap();

    await expect(day(root, "2026-04-20")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      (await loggedEvents(root)).find((event) => event.name === "onCommit"),
    ).toMatchObject({ value: "2026-04-20", trigger: "picker" });
  });

  test("a tap, then a second tap, picks a range", async ({ mount }) => {
    const root = await mount(
      <CalendarHarness range visibleMonths={1} defaultValue={null} />,
    );
    await root.getByRole("button", { name: "Previous month" }).tap();

    await day(root, "2026-10-05").tap();
    await expect(day(root, "2026-10-05")).toHaveClass(/is-range-start/);
    await day(root, "2026-10-09").tap();

    expect(
      (await loggedEvents(root)).find((event) => event.name === "onCommit"),
    ).toMatchObject({
      value: { start: "2026-10-05", end: "2026-10-10" },
      trigger: "picker",
    });
    await expect(day(root, "2026-10-07")).toHaveClass(/is-in-range/);
  });
});

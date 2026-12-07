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

function focusedDate(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      document.activeElement?.getAttribute("data-gridkit-forms-date") ?? null,
  );
}

async function commits(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onCommit")
    .map((event) => event.value);
}

/** The dates of the days marked with `state`, in their own months; read with `expect.poll`, as the marks follow the pointer a render later. */
function marked(root: MountResult, state: string): Promise<string[]> {
  return root
    .locator(`.gridkit-forms-calendar-day.${state}:not(.is-outside)`)
    .evaluateAll((cells) =>
      cells.map((cell) => cell.getAttribute("data-gridkit-forms-date") ?? ""),
    );
}

test.describe("RangeCalendar", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("two clicks pick a range, stored with the day after the last", async ({
    mount,
  }) => {
    const root = await mount(<CalendarHarness range name="stay" />);
    await expect(root.locator(".gridkit-forms-calendar.is-range")).toHaveCount(
      2,
    );

    await day(root, "2026-11-10").click();
    await expect(day(root, "2026-11-10")).toHaveClass(/is-range-start/);
    expect(await commits(root)).toEqual([]);
    await day(root, "2026-12-02").click();

    expect(await commits(root)).toEqual([
      { start: "2026-11-10", end: "2026-12-03" },
    ]);
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ trigger: "picker", changedEnd: "both" });
    await expect(day(root, "2026-11-10")).toHaveAttribute(
      "aria-label",
      /, start of range$/,
    );
    await expect(day(root, "2026-12-02")).toHaveAttribute(
      "aria-label",
      /, end of range$/,
    );
    await expect(day(root, "2026-11-20")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(day(root, "2026-12-03")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(root.getByRole("grid").first()).toHaveAttribute(
      "aria-multiselectable",
      "true",
    );
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["stay.start","2026-11-10"],["stay.end","2026-12-03"]]',
    );
  });

  test("an end before the start swaps them, and the pointer previews the range", async ({
    mount,
  }) => {
    const root = await mount(<CalendarHarness range />);
    await day(root, "2026-11-20").click();
    await day(root, "2026-11-16").hover();

    await expect
      .poll(() => marked(root, "is-preview"))
      .toEqual([
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
      ]);
    await day(root, "2026-11-16").click();

    expect(await commits(root)).toEqual([
      { start: "2026-11-16", end: "2026-11-21" },
    ]);
    await expect.poll(() => marked(root, "is-preview")).toEqual([]);
  });

  test("Enter picks both ends from the keyboard, and Escape drops a range in progress", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness range visibleMonths={1} />);
    await day(root, "2026-11-25").focus();

    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => marked(root, "is-preview"))
      .toEqual(["2026-11-25", "2026-11-26", "2026-11-27"]);
    await page.keyboard.press("Escape");
    await expect.poll(() => marked(root, "is-preview")).toEqual([]);

    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    expect(await commits(root)).toEqual([
      { start: "2026-11-27", end: "2026-12-05" },
    ]);
    expect(await focusedDate(page)).toBe("2026-12-04");
    // The completed range is read once, in long dates.
    await expect(
      root.locator(
        ".gridkit-forms-range-calendar > .gridkit-forms-sr-only[aria-live=polite]",
      ),
    ).toHaveText(
      await page.evaluate(() =>
        new Intl.DateTimeFormat("en-US", {
          dateStyle: "long",
          timeZone: "UTC",
        }).formatRange(
          new Date("2026-11-27T00:00:00Z"),
          new Date("2026-12-04T00:00:00Z"),
        ),
      ),
    );
  });

  test("a mouse drag across days picks the range in one gesture", async ({
    mount,
    page,
  }) => {
    const root = await mount(<CalendarHarness range />);
    const start = await day(root, "2026-11-03").boundingBox();
    const end = await day(root, "2026-11-12").boundingBox();
    if (start === null || end === null) {
      throw new Error("The days are not laid out.");
    }

    await page.mouse.move(
      start.x + start.width / 2,
      start.y + start.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
      steps: 5,
    });
    await expect.poll(() => marked(root, "is-preview")).toHaveLength(10);
    await page.mouse.up();

    expect(await commits(root)).toEqual([
      { start: "2026-11-03", end: "2026-11-13" },
    ]);
    expect(await focusedDate(page)).toBe("2026-11-12");
    await expect(eventItems(root)).toHaveText([
      "onFocus",
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
    ]);
  });

  test("a disabled day is never an end, but a range may cross it", async ({
    mount,
  }) => {
    const root = await mount(
      <CalendarHarness range visibleMonths={1} disabledDays={[15]} />,
    );
    // Playwright will not click an element marked aria-disabled.
    await day(root, "2026-11-15").click({ force: true });
    await expect.poll(() => marked(root, "is-preview")).toEqual([]);
    await day(root, "2026-11-14").click();
    await day(root, "2026-11-16").click();

    expect(await commits(root)).toEqual([
      { start: "2026-11-14", end: "2026-11-17" },
    ]);
  });

  test('bounds="[]" stores the last day itself', async ({ mount }) => {
    const root = await mount(
      <CalendarHarness range visibleMonths={1} bounds="[]" />,
    );
    await day(root, "2026-11-02").click();
    await day(root, "2026-11-04").click();

    expect(await commits(root)).toEqual([
      { start: "2026-11-02", end: "2026-11-04" },
    ]);
  });

  test("a value shows its days inclusive, from the start's month", async ({
    mount,
  }) => {
    const root = await mount(
      <CalendarHarness
        range
        visibleMonths={1}
        defaultValue={{ start: "2026-03-01", end: "2026-03-04" }}
      />,
    );
    await expect
      .poll(() => marked(root, "is-selected"))
      .toEqual(["2026-03-01", "2026-03-02", "2026-03-03"]);
    await expect(day(root, "2026-03-01")).toHaveAttribute("tabindex", "0");
  });

  test("shows one month where two do not fit", async ({ mount }) => {
    const root = await mount(<CalendarHarness range width={20} />);
    await expect(root.locator(".gridkit-forms-calendar.is-range")).toHaveCount(
      1,
    );
    await root.getByRole("button", { name: "Next month" }).click();
    await expect(day(root, "2026-12-25")).toHaveAttribute("tabindex", "0");
  });
});

test.describe("calendars under forced colours", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
    await page.emulateMedia({ forcedColors: "active" });
  });

  /** A cell's colours, and the system's Highlight and HighlightText to compare them with. */
  function colours(cell: Locator) {
    return cell.evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.color = "HighlightText";
      probe.style.backgroundColor = "Highlight";
      document.body.append(probe);
      const system = getComputedStyle(probe);
      const own = getComputedStyle(element);
      const result = {
        matches:
          own.color === system.color &&
          own.backgroundColor === system.backgroundColor,
        boxShadow: own.boxShadow,
      };
      probe.remove();
      return result;
    });
  }

  test("a range's ends and middle take the system's selection colours", async ({
    mount,
  }) => {
    const root = await mount(
      <CalendarHarness
        range
        defaultValue={{ start: "2026-11-02", end: "2026-11-06" }}
      />,
    );
    for (const date of ["2026-11-02", "2026-11-03", "2026-11-05"]) {
      expect([date, await colours(day(root, date))]).toEqual([
        date,
        { matches: true, boxShadow: "none" },
      ]);
    }
  });

  test("a chosen day, today among them, takes them without the accent's rings", async ({
    mount,
  }) => {
    const root = await mount(<CalendarHarness defaultValue="2026-11-25" />);
    expect(await colours(day(root, "2026-11-25"))).toEqual({
      matches: true,
      boxShadow: "none",
    });
  });
});

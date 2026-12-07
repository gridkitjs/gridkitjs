// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DatesLocaleHarness from "./support/forms/DatesLocaleHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

/**
 * 05:00 UTC on Thursday 26 November 2026: still the 25th in Los Angeles,
 * already the 26th in Berlin, so "today" tells the two zones apart.
 */
const NOW = new Date("2026-11-26T05:00:00Z");

const ZONES = [
  {
    timeZone: "America/Los_Angeles",
    today: "2026-11-25",
    /** 14 March 2026 15:05, after the clocks went forward on 8 March. */
    call: "2026-03-14T22:05:00.000Z",
  },
  {
    timeZone: "Europe/Berlin",
    today: "2026-11-26",
    /** 14 March 2026 15:05, before the clocks go forward on 29 March. */
    call: "2026-03-14T14:05:00.000Z",
  },
] as const;

const LOCALES = [
  { locale: "en-US", dir: "ltr" },
  { locale: "de-DE", dir: "ltr" },
  { locale: "ja-JP", dir: "ltr" },
  { locale: "ar-EG", dir: "rtl" },
  { locale: "he-IL", dir: "rtl" },
] as const;

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
};
const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

/** A wall clock, `yyyy-mm-ddThh:mm`, split into what each segment types. */
interface WallClock {
  readonly year: string;
  readonly month: string;
  readonly day: string;
  readonly hour: number;
  readonly minute: string;
}

function wallClock(iso: string): WallClock {
  return {
    year: iso.slice(0, 4),
    month: iso.slice(5, 7),
    day: iso.slice(8, 10),
    hour: Number(iso.slice(11, 13) || "0"),
    minute: iso.slice(14, 16) || "00",
  };
}

/** What to type into a segment of `type` for `clock`, in a 12- or 24-hour field. */
function keysFor(type: string, clock: WallClock, twelveHour: boolean): string {
  switch (type) {
    case "year":
      return clock.year;
    case "month":
      return clock.month;
    case "day":
      return clock.day;
    case "hour": {
      const hour = twelveHour ? clock.hour % 12 || 12 : clock.hour;
      return String(hour).padStart(2, "0");
    }
    case "minute":
      return clock.minute;
    case "dayPeriod":
      return clock.hour < 12 ? "a" : "p";
    default:
      throw new Error(`No keys for a ${type} segment`);
  }
}

function segments(scope: Locator): Locator {
  return scope.locator("input[data-gridkit-forms-segment]");
}

/** Each segment's type and text, in the order typing moves through them. */
function segmentsOf(scope: Locator): Promise<{ type: string; text: string }[]> {
  return segments(scope).evaluateAll((inputs) =>
    inputs.map((input) => ({
      type: input.getAttribute("data-gridkit-forms-segment") ?? "",
      text: (input as HTMLInputElement).value,
    })),
  );
}

/**
 * Types `iso` into the segments in `scope` from the first, in the
 * locale's order, letting each full segment move on by itself.
 */
async function typeClock(
  page: Page,
  scope: Locator,
  iso: string,
): Promise<void> {
  // The segments can draw a frame after the mount resolves.
  await segments(scope).first().waitFor();
  const shown = await segmentsOf(scope);
  const twelveHour = shown.some((segment) => segment.type === "dayPeriod");
  const clock = wallClock(iso);
  await segments(scope).first().click();
  for (const { type } of shown) {
    await page.keyboard.type(keysFor(type, clock, twelveHour));
  }
}

/**
 * Each segment's text as `Intl` writes `iso` in the browser, by segment
 * type: the order, digits and day period the locale uses.
 */
function intlParts(
  page: Page,
  locale: string,
  options: Intl.DateTimeFormatOptions,
  iso: string,
): Promise<Record<string, string>> {
  return page.evaluate(
    ([tag, format, moment]) => {
      const parts: Record<string, string> = {};
      for (const part of new Intl.DateTimeFormat(tag, {
        ...format,
        timeZone: "UTC",
      }).formatToParts(new Date(moment))) {
        parts[part.type] = part.value;
      }
      return parts;
    },
    [locale, options, `${iso}Z`] as const,
  );
}

/** Expects the segments in `scope` to show `iso` as `Intl` writes it. */
async function expectShown(
  page: Page,
  scope: Locator,
  locale: string,
  options: Intl.DateTimeFormatOptions,
  iso: string,
): Promise<void> {
  const parts = await intlParts(page, locale, options, iso);
  const shown = await segmentsOf(scope);
  expect(shown.map(({ text }) => text)).toEqual(
    shown.map(({ type }) => parts[type]),
  );
}

async function lastEvent(root: MountResult, name: string) {
  const events = (await loggedEvents(root)).filter(
    (event) => event.name === name,
  );
  return events.at(-1);
}

function group(root: MountResult, label: string): Locator {
  return root.getByRole("group", { name: label, exact: true });
}

function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

for (const zone of ZONES) {
  for (const { locale, dir } of LOCALES) {
    test.describe(`date inputs in ${locale} (${dir}), ${zone.timeZone}`, () => {
      test.use({ timezoneId: zone.timeZone });
      test.beforeEach(async ({ page }) => {
        await page.clock.install({ time: NOW });
      });

      const harness = (
        <DatesLocaleHarness
          locale={locale}
          dir={dir}
          timeZone={zone.timeZone}
        />
      );

      test("DateInput types a day in the locale's order and writes it the locale's way", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const day = group(root, "Day");
        await typeClock(page, day, "2026-03-14");
        await page.keyboard.press("Enter");

        await expectShown(page, day, locale, DATE_OPTIONS, "2026-03-14T00:00");
        const commit = await lastEvent(root, "Day onCommit");
        expect(commit?.value).toBe("2026-03-14");
        expect(commit?.formatted).toBe(
          await page.evaluate(
            (tag) =>
              new Intl.DateTimeFormat(tag, {
                dateStyle: "medium",
                timeZone: "UTC",
              }).format(new Date("2026-03-14T00:00:00Z")),
            locale,
          ),
        );
      });

      test("DateInput reads t as today in the zone", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        await segments(group(root, "Day")).first().click();
        await page.keyboard.type("t");
        await page.keyboard.press("Enter");

        expect((await lastEvent(root, "Day onCommit"))?.value).toBe(zone.today);
      });

      test("TimeInput types a time in the locale's hour cycle", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const time = group(root, "Time");
        await typeClock(page, time, "2026-03-14T15:05");
        await page.keyboard.press("Enter");

        await expectShown(page, time, locale, TIME_OPTIONS, "2026-03-14T15:05");
        expect((await lastEvent(root, "Time onCommit"))?.value).toBe("15:05");
      });

      test("DateTimeInput types a wall clock, and an instant in the zone", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const options = { ...DATE_OPTIONS, ...TIME_OPTIONS };
        for (const label of ["Meeting", "Call"]) {
          const field = group(root, label);
          await typeClock(page, field, "2026-03-14T15:05");
          await page.keyboard.press("Enter");
          await expectShown(page, field, locale, options, "2026-03-14T15:05");
        }

        expect((await lastEvent(root, "Meeting onCommit"))?.value).toBe(
          "2026-03-14T15:05",
        );
        expect((await lastEvent(root, "Call onCommit"))?.value).toBe(zone.call);
      });

      test("the range inputs type both ends: a half-open date range, an overnight shift and a visit", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const ranges = [
          {
            label: "Stay",
            options: DATE_OPTIONS,
            start: "2026-03-14T00:00",
            end: "2026-03-20T00:00",
            value: { start: "2026-03-14", end: "2026-03-21" },
          },
          {
            label: "Shift",
            options: TIME_OPTIONS,
            start: "2026-03-14T22:00",
            end: "2026-03-14T06:00",
            value: { start: "22:00", end: "06:00", overnight: true },
          },
          {
            label: "Visit",
            options: { ...DATE_OPTIONS, ...TIME_OPTIONS },
            start: "2026-03-14T09:00",
            end: "2026-03-14T17:00",
            value: { start: "2026-03-14T09:00", end: "2026-03-14T17:00" },
          },
        ];
        for (const range of ranges) {
          const field = group(root, range.label);
          const start = field.locator(".gridkit-forms-range-start");
          const end = field.locator(".gridkit-forms-range-end");
          await typeClock(page, start, range.start);
          await typeClock(page, end, range.end);
          await page.keyboard.press("Enter");

          await expectShown(page, start, locale, range.options, range.start);
          await expectShown(page, end, locale, range.options, range.end);
          expect(
            (await lastEvent(root, `${range.label} onCommit`))?.value,
          ).toEqual(range.value);
        }
      });

      test("PeriodInput types a month and DurationInput a duration", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const billing = group(root, "Billing");
        await typeClock(page, billing, "2026-03-01");
        await page.keyboard.press("Enter");
        await expectShown(
          page,
          billing,
          locale,
          { year: "numeric", month: "2-digit" },
          "2026-03-01T00:00",
        );
        expect((await lastEvent(root, "Billing onCommit"))?.value).toBe(
          "2026-03",
        );

        const spent = root.getByRole("spinbutton", { name: "Spent" });
        await spent.click();
        await page.keyboard.type("1:30");
        await page.keyboard.press("Enter");
        expect((await lastEvent(root, "Spent onCommit"))?.value).toBe(90);
      });

      test("the calendars start on today in the zone and move with the direction's arrows", async ({
        mount,
        page,
      }) => {
        const root = await mount(harness);
        const forward = dir === "rtl" ? -1 : 1;
        const [calendar, rangeCalendar] = [
          root.locator(".gridkit-forms-calendar").first(),
          root.locator(".gridkit-forms-range-calendar"),
        ];
        const todayIn = (scope: Locator) =>
          scope.locator(
            `[data-gridkit-forms-date="${zone.today}"]:not(.is-outside)`,
          );

        await expect(calendar.getByRole("grid")).toHaveAccessibleName(
          await page.evaluate(
            ([tag, day]) =>
              new Intl.DateTimeFormat(tag, {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              }).format(new Date(`${day}T00:00:00Z`)),
            [locale, zone.today] as const,
          ),
        );
        await todayIn(calendar).focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        expect((await lastEvent(root, "Inspection onChange"))?.value).toBe(
          addDays(zone.today, forward),
        );

        await todayIn(rangeCalendar).focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        const other = addDays(zone.today, 2 * forward);
        const [first, last] =
          forward > 0 ? [zone.today, other] : [other, zone.today];
        expect((await lastEvent(root, "Blocked onChange"))?.value).toEqual({
          start: first,
          end: addDays(last, 1),
        });
      });
    });
  }
}

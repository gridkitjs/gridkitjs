// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateInputHarness from "./support/forms/DateInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

const NOW = new Date("2026-11-25T10:00:00Z");

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", { name: `Due ${name}`, exact: true });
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

/** Each segment's text for `dateTime` (a wall clock) as `Intl` writes it in the browser. */
function partsOf(
  page: Page,
  dateTime: string,
  locale: string,
): Promise<string[]> {
  return page.evaluate(
    ([at, tag]) =>
      new Intl.DateTimeFormat(tag, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "UTC",
      })
        .formatToParts(new Date(`${at}:00Z`))
        .filter((part) => part.type !== "literal")
        .map((part) => part.value),
    [dateTime, locale] as const,
  );
}

/** A wall clock's time as `Intl` writes it in the browser, `timeStyle: "short"`. */
function shortTime(page: Page, time: string, locale: string): Promise<string> {
  return page.evaluate(
    ([at, tag]) =>
      new Intl.DateTimeFormat(tag, {
        timeStyle: "short",
        timeZone: "UTC",
      }).format(new Date(`1970-01-01T${at}:00Z`)),
    [time, locale] as const,
  );
}

test.describe("DateTimeInput: a wall clock", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("types a date and a time as one field", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" locale="de-DE" />,
    );
    await segment(root, "day").click();

    await page.keyboard.type("140320261505");

    expect(await segmentTexts(root)).toEqual(["14", "03", "2026", "15", "05"]);
    expect((await changes(root)).at(-1)).toBe("2026-03-14T15:05");
  });

  test("a date left without a time takes defaultTime", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="dateTime" locale="de-DE" defaultTime="09:00" />,
    );
    await segment(root, "day").click();
    await page.keyboard.type("14032026");

    await page.keyboard.press("Tab");

    expect((await changes(root)).at(-1)).toBe("2026-03-14T09:00");
    expect(await segmentTexts(root)).toEqual(
      await partsOf(page, "2026-03-14T09:00", "de-DE"),
    );
  });

  test("a shortcut sets the date and keeps the time already typed", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="dateTime"
        locale="de-DE"
        defaultValue="2026-03-14T15:05"
      />,
    );
    await segment(root, "day").click();

    await page.keyboard.type("t");
    expect((await changes(root)).at(-1)).toBe("2026-11-25T15:05");

    await segment(root, "day").click();
    await page.keyboard.type("+3");
    await page.keyboard.press("Enter");
    expect((await changes(root)).at(-1)).toBe("2026-11-28T15:05");
    expect(await segmentTexts(root)).toEqual(["28", "11", "2026", "15", "05"]);
  });
});

test.describe("DateTimeInput: an instant in Europe/Berlin", () => {
  test.use({ timezoneId: "Europe/Berlin" });
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("a wall clock in the skipped hour reads as the hour after, with an info message", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="instant" locale="de-DE" />,
    );
    await segment(root, "day").click();

    await page.keyboard.type("290320260230");

    const change = (await loggedEvents(root)).findLast(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({
      value: "2026-03-29T01:30:00.000Z",
      zone: { reading: "skipped", offset: "+02:00" },
    });
    const typed = await shortTime(page, "02:30", "de-DE");
    const read = await shortTime(page, "03:30", "de-DE");
    const message = `Clocks go forward here: ${typed} is read as ${read}`;
    await page.keyboard.press("Enter");
    await expect(segment(root, "day")).toHaveAccessibleDescription(
      `Information: ${message}`,
    );
    expect(await segmentTexts(root)).toEqual(
      await partsOf(page, "2026-03-29T03:30", "de-DE"),
    );
  });

  test("with disambiguation reject the skipped hour is unreadable", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="instant"
        locale="de-DE"
        disambiguation="reject"
      />,
    );
    await segment(root, "day").click();
    await page.keyboard.type("290320260230");
    await page.keyboard.press("Enter");

    const typed = await shortTime(page, "02:30", "de-DE");
    await expect(segment(root, "day")).toHaveAccessibleDescription(
      `Error: ${typed} doesn't exist here: clocks go forward`,
    );
    // The date read at its default time before the hour was typed, and stays.
    expect((await changes(root)).at(-1)).toBe("2026-03-28T23:00:00.000Z");
  });

  test("an instant is shown as the wall clock of the zone it names", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="instant"
        locale="de-DE"
        timeZone="America/Los_Angeles"
        defaultValue="2026-03-14T14:05:00.000Z"
        name="due"
      />,
    );
    await expect(segment(root, "day")).toHaveValue("14");

    expect(await segmentTexts(root)).toEqual(
      await partsOf(page, "2026-03-14T07:05", "de-DE"),
    );
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      '[["due","2026-03-14T14:05:00.000Z"]]',
    );
  });
});

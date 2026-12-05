// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateInputHarness from "./support/forms/DateInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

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

/** A time as `Intl` writes it in the browser, in `options`'s fields. */
function written(
  page: Page,
  time: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Promise<string> {
  return page.evaluate(
    ([at, tag, format]) =>
      new Intl.DateTimeFormat(tag, { ...format, timeZone: "UTC" }).format(
        new Date(`1970-01-01T${at}Z`),
      ),
    [time, locale, options] as const,
  );
}

test.describe("TimeInput", () => {
  test("en-US types a 12-hour time, the day period by its first letter", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness input="time" />);
    await segment(root, "hour").click();

    await page.keyboard.type("305p");

    expect(await changes(root)).toEqual(["15:05"]);
    expect(await segmentTexts(root)).toEqual(
      (
        await written(page, "15:05:00", "en-US", {
          hour: "numeric",
          minute: "2-digit",
          hourCycle: "h12",
        })
      )
        .split(/[:\s]/u)
        .filter(Boolean),
    );
  });

  test("de-DE types a 24-hour time with no day period", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness input="time" locale="de-DE" />);
    await segment(root, "hour").click();

    await page.keyboard.type("1505");

    expect(await segmentTexts(root)).toEqual(["15", "05"]);
    // A one-digit minute is a minute, so "15:0" reads as 15:00 on the way.
    expect(await changes(root)).toEqual(["15:00", "15:05"]);
    await expect(segment(root, "AM/PM")).toHaveCount(0);
  });

  test("hourCycle sets a 24-hour clock in en-US", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness input="time" hourCycle="h23" />);
    await segment(root, "hour").click();

    await page.keyboard.type("1505");

    expect(await segmentTexts(root)).toEqual(["15", "05"]);
  });

  test("ArrowUp on the minutes steps by minuteStep and snaps to it", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        input="time"
        locale="de-DE"
        minuteStep={15}
        defaultValue="09:07"
      />,
    );
    await segment(root, "minute").click();

    await page.keyboard.press("ArrowUp");
    await expect(segment(root, "minute")).toHaveValue("15");
    await page.keyboard.press("ArrowUp");
    await expect(segment(root, "minute")).toHaveValue("30");
    await page.keyboard.press("ArrowDown");
    await expect(segment(root, "minute")).toHaveValue("15");
    expect((await changes(root)).at(-1)).toBe("09:15");
  });

  test("precision second adds a seconds segment and keeps seconds", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" precision="second" />,
    );
    await segment(root, "hour").click();

    await page.keyboard.type("150509");

    expect(await segmentTexts(root)).toEqual(["15", "05", "09"]);
    expect((await changes(root)).at(-1)).toBe("15:05:09");
  });

  test("min and max show their messages", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="de-DE" min="09:00" max="17:00" />,
    );
    await segment(root, "hour").click();
    await page.keyboard.type("0830");
    await page.keyboard.press("Enter");

    await expect(segment(root, "hour")).toHaveAccessibleDescription(
      `Error: Enter ${await written(page, "09:00:00", "de-DE", { timeStyle: "short" })} or later`,
    );
  });

  test("display mode writes the time in the locale's short style", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness input="time" mode="display" defaultValue="15:05" />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      await written(page, "15:05:00", "en-US", { timeStyle: "short" }),
    );
  });
});

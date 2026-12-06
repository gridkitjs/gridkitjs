// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateInputHarness from "./support/forms/DateInputHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

/** 10:00 UTC on Wednesday 25 November 2026: today in Europe and America alike. */
const NOW = new Date("2026-11-25T10:00:00Z");

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", { name: `Due ${name}`, exact: true });
}

function calendarButton(root: MountResult): Locator {
  return root.getByRole("button", { name: "Choose date" });
}

function popup(page: Page): Locator {
  return page.getByRole("dialog", { name: "Choose date" });
}

/** The day cell of `date` in the popup's month. */
function day(page: Page, date: string): Locator {
  return popup(page).locator(
    `[data-gridkit-forms-date="${date}"]:not(.is-outside)`,
  );
}

async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

async function eventNames(root: MountResult): Promise<string[]> {
  return (await loggedEvents(root)).map((event) => event.name);
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test.describe("DateInput: opening the calendar", () => {
  test("the button opens it on today, focused, and reports the button", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    const button = calendarButton(root);
    await expect(button).toHaveAttribute("aria-haspopup", "dialog");
    await expect(button).toHaveAttribute("aria-expanded", "false");

    await button.click();

    await expect(popup(page)).toBeVisible();
    await expect(popup(page)).toHaveAttribute("aria-modal", "true");
    await expect(day(page, "2026-11-25")).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(button).toHaveClass(/\bis-open\b/);
    await expect(root.getByTestId("open-changes")).toHaveText("true:button");
  });

  test("F4 in a segment opens it on the value's day", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness defaultValue="2026-03-14" />);
    await segment(root, "day").click();

    await page.keyboard.press("F4");

    await expect(day(page, "2026-03-14")).toBeFocused();
    await expect(day(page, "2026-03-14")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(root.getByTestId("open-changes")).toHaveText("true:keyboard");
  });

  test("Alt+ArrowDown in a segment opens it", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();

    await page.keyboard.press("Alt+ArrowDown");

    await expect(day(page, "2026-11-25")).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText("true:keyboard");
  });

  test("opening it neither commits nor blurs the field", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();
    await page.keyboard.type("03");
    await clearEvents(root);

    await page.keyboard.press("F4");
    await expect(day(page, "2026-11-25")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    await expect(popup(page)).toBeVisible();
    expect(await eventNames(root)).toEqual([]);
  });

  test("no button and no key open it with picker={false}", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness picker={false} />);
    await expect(calendarButton(root)).toHaveCount(0);
    await segment(root, "month").click();

    await page.keyboard.press("F4");

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "month")).toBeFocused();
  });

  test("a read-only field has no button", async ({ mount }) => {
    const root = await mount(<DateInputHarness readOnly />);
    await expect(segment(root, "month")).toBeVisible();
    await expect(calendarButton(root)).toHaveCount(0);
  });

  test("the popup takes the field's direction", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness dir="rtl" />);
    await calendarButton(root).click();

    await expect(popup(page)).toHaveAttribute("dir", "rtl");
  });
});

test.describe("DateInput: choosing in the calendar", () => {
  test("a click on a day commits it with the picker, closes and returns focus", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness defaultValue="2026-03-14" />);
    await segment(root, "day").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await expect(day(page, "2026-03-14")).toBeFocused();

    await day(page, "2026-03-20").click();

    await expect(popup(page)).toHaveCount(0);
    expect(await segmentTexts(root)).toEqual(["03", "20", "2026"]);
    await expect(segment(root, "day")).toBeFocused();
    await expect(eventItems(root)).toHaveText([
      "onBeforeChange picker",
      "onChange picker",
      "onValidate picker",
      "onBeforeCommit picker picker",
      "onCommit picker picker",
    ]);
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ value: "2026-03-20", segment: null });
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:picker",
    );
  });

  test("Enter on the focused day chooses it", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();
    await page.keyboard.press("F4");
    await expect(day(page, "2026-11-25")).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");

    await expect(popup(page)).toHaveCount(0);
    expect(await segmentTexts(root)).toEqual(["11", "26", "2026"]);
    await expect(segment(root, "month")).toBeFocused();
  });

  test("a disabled day is not chosen", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness disabledDays={[26]} />);
    await calendarButton(root).click();

    await day(page, "2026-11-26").click({ force: true });

    await expect(popup(page)).toBeVisible();
    expect(await segmentTexts(root)).toEqual(["", "", ""]);
  });

  test("leaving after a pick blurs the field once", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();
    await page.keyboard.press("F4");
    await page.keyboard.press("Enter");
    await expect(popup(page)).toHaveCount(0);

    await root.getByRole("textbox", { name: "Next" }).click();

    expect(
      (await eventNames(root)).filter((name) => name === "onBlur"),
    ).toHaveLength(1);
  });
});

test.describe("DateInput: closing the calendar", () => {
  test("Escape closes it, returns focus to the segment and commits nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness defaultValue="2026-03-14" />);
    await segment(root, "year").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await expect(day(page, "2026-03-14")).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "year")).toBeFocused();
    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    expect(await eventNames(root)).toEqual([]);
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:escape",
    );
  });

  test("Escape in the month view goes back to the days first", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await calendarButton(root).click();
    await popup(page).getByRole("button", { name: "November 2026" }).click();
    await expect(
      popup(page).getByRole("button", { name: "November 2026" }),
    ).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");

    await expect(popup(page)).toBeVisible();
    await expect(day(page, "2026-11-25")).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(popup(page)).toHaveCount(0);
  });

  test("a press on another control closes it and leaves focus there", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await calendarButton(root).click();
    await expect(day(page, "2026-11-25")).toBeFocused();

    const before = root.getByRole("textbox", { name: "Before" });
    await before.click();

    await expect(popup(page)).toHaveCount(0);
    await expect(before).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:outside",
    );
  });

  test("focus moved out by a script closes it, stays there and blurs the field", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await expect(day(page, "2026-11-25")).toBeFocused();

    const before = root.getByRole("textbox", { name: "Before" });
    await before.focus();

    await expect(popup(page)).toHaveCount(0);
    await expect(before).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:blur",
    );
    expect(await eventNames(root)).toContain("onBlur");
  });

  test("the window losing focus closes it and returns focus to the segment", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "day").click();
    await clearEvents(root);
    await page.keyboard.press("F4");
    await expect(day(page, "2026-11-25")).toBeFocused();

    await page.evaluate(() => window.dispatchEvent(new Event("blur")));

    await expect(popup(page)).toHaveCount(0);
    await expect(segment(root, "day")).toBeFocused();
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:keyboard false:blur",
    );
    expect(await eventNames(root)).toEqual([]);
  });

  test("the button closes it again", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness />);
    await calendarButton(root).click();
    await expect(popup(page)).toBeVisible();

    await calendarButton(root).click();

    await expect(popup(page)).toHaveCount(0);
    await expect(calendarButton(root)).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(root.getByTestId("open-changes")).toHaveText(
      "true:button false:button",
    );
  });

  test("unmounting while open takes the popup away", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await calendarButton(root).click();
    await expect(popup(page)).toBeVisible();

    await root.unmount();

    await expect(popup(page)).toHaveCount(0);
  });
});

test.describe("DateInput: focus goes back to what opened the calendar", () => {
  const openers = {
    button: {
      open: (root: MountResult) => calendarButton(root).click(),
      opener: calendarButton,
    },
    keyboard: {
      open: async (root: MountResult, page: Page) => {
        await segment(root, "day").click();
        await page.keyboard.press("F4");
      },
      opener: (root: MountResult) => segment(root, "day"),
    },
  } as const;
  const closes = {
    escape: (_root: MountResult, page: Page) => page.keyboard.press("Escape"),
    picker: (_root: MountResult, page: Page) => day(page, "2026-11-20").click(),
    outside: (root: MountResult) => root.getByText("Outside").click(),
  } as const;

  for (const [openedBy, { open, opener }] of Object.entries(openers)) {
    for (const [reason, close] of Object.entries(closes)) {
      test(`opened by the ${openedBy}, closed by ${reason}`, async ({
        mount,
        page,
      }) => {
        const root = await mount(<DateInputHarness />);
        await clearEvents(root);
        await open(root, page);
        await expect(day(page, "2026-11-25")).toBeFocused();

        await close(root, page);

        await expect(popup(page)).toHaveCount(0);
        await expect(opener(root)).toBeFocused();
        await expect(root.getByTestId("open-changes")).toHaveText(
          `true:${openedBy} false:${reason}`,
        );
        expect(await eventNames(root)).not.toContain("onBlur");
      });
    }
  }
});

test.describe("DateInput: the calendar on touch @touch", () => {
  test("a tap on the button opens it and a tap on a day chooses it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    const button = await calendarButton(root).boundingBox();
    if (button === null) throw new Error("no calendar button");

    await page.touchscreen.tap(
      button.x + button.width / 2,
      button.y + button.height / 2,
    );
    await expect(popup(page)).toBeVisible();
    const cell = await day(page, "2026-11-27").boundingBox();
    if (cell === null) throw new Error("no day cell");
    await page.touchscreen.tap(
      cell.x + cell.width / 2,
      cell.y + cell.height / 2,
    );

    await expect(popup(page)).toHaveCount(0);
    expect(await segmentTexts(root)).toEqual(["11", "27", "2026"]);
  });
});

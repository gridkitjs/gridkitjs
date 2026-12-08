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

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/** A day as `Intl` writes it in the browser, `dateStyle: "medium"` unless given. */
function formatted(
  page: Page,
  date: string,
  locale = "en-US",
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): Promise<string> {
  return page.evaluate(
    ([day, tag, format]) =>
      new Intl.DateTimeFormat(tag, { ...format, timeZone: "UTC" }).format(
        new Date(`${day}T00:00:00Z`),
      ),
    [date, locale, options] as const,
  );
}

/** Copies `text` through the "Next" field, so a real paste can put it anywhere. */
async function copyText(root: MountResult, page: Page, text: string) {
  const next = root.getByRole("textbox", { name: "Next" });
  await next.fill(text);
  await next.selectText();
  await page.keyboard.press("ControlOrMeta+c");
}

test.describe("DateInput: typing", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("types an en-US date and fires the events in order", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();
    await page.keyboard.type("314202");
    await clearEvents(root);

    await page.keyboard.type("6");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    await expect(eventItems(root)).toHaveText([
      "onBeforeInput typing",
      "onInput typing",
      "onBeforeChange typing",
      "onChange typing",
      "onValidate typing",
    ]);
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({
      value: "2026-03-14",
      text: "03/14/2026",
      segment: "year",
      shortcut: null,
      formatted: await formatted(page, "2026-03-14"),
    });

    await clearEvents(root);
    await page.keyboard.press("Tab");
    await expect(eventItems(root)).toHaveText([
      "onBeforeCommit typing tab",
      "onCommit typing tab",
    ]);
    // Tab stops on the calendar button, still in the field, then leaves it.
    await expect(
      root.getByRole("button", { name: "Choose date" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(eventItems(root)).toHaveText([
      "onBeforeCommit typing tab",
      "onCommit typing tab",
      "onBlur",
    ]);
  });

  test("types in de-DE and ja-JP order", async ({ mount, page }) => {
    const german = await mount(<DateInputHarness locale="de-DE" />);
    await segment(german, "day").click();
    await page.keyboard.type("14032026");
    expect(await segmentTexts(german)).toEqual(["14", "03", "2026"]);
    expect(await changes(german)).toEqual(["2026-03-14"]);
    await german.unmount();

    const japanese = await mount(<DateInputHarness locale="ja-JP" />);
    await segment(japanese, "year").click();
    await page.keyboard.type("2026314");
    expect(await segmentTexts(japanese)).toEqual(["2026", "03", "14"]);
    // A one-digit day is a day, so the first digit reads as the 1st.
    expect(await changes(japanese)).toEqual(["2026-03-01", "2026-03-14"]);
  });

  test("ArrowUp starts an empty segment at today, and steps report source step", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");

    expect(await segmentTexts(root)).toEqual(["11", "25", "2026"]);
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ value: "2026-11-25", source: "step" });
  });

  test("a step never leaves min and max", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness
        defaultValue="2026-03-30"
        min="2026-03-02"
        max="2026-03-31"
      />,
    );
    await segment(root, "day").click();

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");

    expect(await segmentTexts(root)).toEqual(["03", "31", "2026"]);
  });

  test("t is today, and +3 typed in the box is applied by Enter", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("t");
    expect(await changes(root)).toEqual(["2026-11-25"]);
    expect(
      (await loggedEvents(root)).find((event) => event.name === "onChange"),
    ).toMatchObject({ shortcut: "t", reading: { kind: "shortcut" } });

    await page.keyboard.type("+3");
    const box = root.getByRole("textbox", { name: "Due", exact: true });
    await expect(box).toBeFocused();
    await page.keyboard.press("Enter");

    expect(await segmentTexts(root)).toEqual(["11", "28", "2026"]);
    expect((await changes(root)).at(-1)).toBe("2026-11-28");
  });

  test("with shortcuts off a letter is refused", async ({ mount, page }) => {
    const root = await mount(<DateInputHarness shortcuts={false} />);
    await segment(root, "month").click();

    await page.keyboard.type("t");

    expect(await segmentTexts(root)).toEqual(["", "", ""]);
    expect(await changes(root)).toEqual([]);
  });

  test("a paste is read whole, and an unreadable one is refused", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness />);
    await copyText(root, page, "2026-03-14");
    await segment(root, "day").click();
    await page.keyboard.press("ControlOrMeta+v");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    expect(
      (await loggedEvents(root)).find((event) => event.name === "onChange"),
    ).toMatchObject({ value: "2026-03-14", source: "paste" });

    await copyText(root, page, "next Tuesday");
    await segment(root, "day").click();
    await page.keyboard.press("ControlOrMeta+v");
    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
  });
});

test.describe("DateInput: value and states", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
  });

  test("an incomplete date keeps the last value and says so once committed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness defaultValue="2026-03-14" />);
    await segment(root, "day").click();
    await page.keyboard.press("Delete");
    await page.keyboard.press("Enter");

    await expect(segment(root, "month")).toHaveAccessibleDescription(
      "Error: Complete the date",
    );
    await expect(segment(root, "month")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(await changes(root)).toEqual([]);
  });

  test("min, max and disabled days show their messages", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness
        min="2026-03-01"
        max="2026-03-31"
        disabledDays={[15]}
      />,
    );
    await segment(root, "month").click();
    await page.keyboard.type("02282026");
    await page.keyboard.press("Enter");
    await expect(segment(root, "month")).toHaveAccessibleDescription(
      `Error: Enter ${await formatted(page, "2026-03-01")} or later`,
    );

    await segment(root, "month").click();
    await page.keyboard.type("04");
    await page.keyboard.press("Enter");
    await expect(segment(root, "month")).toHaveAccessibleDescription(
      `Error: Enter ${await formatted(page, "2026-03-31")} or earlier`,
    );

    await segment(root, "month").click();
    await page.keyboard.type("0315");
    await page.keyboard.press("Enter");
    await expect(segment(root, "month")).toHaveAccessibleDescription(
      "Error: This date isn't available",
    );
  });

  test('with showMessages="input" a message shows as the date is typed, before any commit', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness min="2026-03-01" showMessages="input" />,
    );
    await expect(segment(root, "month")).toHaveAccessibleDescription("");
    await segment(root, "month").click();
    await page.keyboard.type("02282026");
    await expect(segment(root, "month")).toHaveAccessibleDescription(
      `Error: Enter ${await formatted(page, "2026-03-01")} or later`,
    );
    await expect(root.getByRole("list", { name: "Events" })).not.toContainText(
      "onCommit",
    );
  });

  test("the clear button empties and commits, firing onClear first", async ({
    mount,
  }) => {
    const root = await mount(
      <DateInputHarness clearable defaultValue="2026-03-14" />,
    );

    await root.getByRole("button", { name: "Clear", exact: true }).click();

    expect(await segmentTexts(root)).toEqual(["", "", ""]);
    const names = (await loggedEvents(root)).map((event) => event.name);
    expect(names[0]).toBe("onClear");
    expect(names).toContain("onCommit");
  });

  test("submits the ISO value through its hidden input", async ({ mount }) => {
    const root = await mount(
      <DateInputHarness name="due" locale="de-DE" defaultValue="2026-03-14" />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      '[["due","2026-03-14"]]',
    );
  });

  test("Enter in a segment submits the form", async ({ mount }) => {
    const root = await mount(
      <DateInputHarness name="due" locale="de-DE" defaultValue="2026-03-14" />,
    );

    await root.getByRole("spinbutton").first().press("Enter");

    await expect(root.getByTestId("submitted")).toHaveText(
      '[["due","2026-03-14"]]',
    );
  });

  test("display mode shows the value as text", async ({ mount, page }) => {
    const root = await mount(
      <DateInputHarness mode="display" defaultValue="2026-03-14" />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      await formatted(page, "2026-03-14"),
    );
    await expect(root.getByRole("spinbutton")).toHaveCount(0);
  });

  test("read-only segments take focus but neither typing nor steps", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateInputHarness readOnly defaultValue="2026-03-14" />,
    );
    await segment(root, "day").click();

    await page.keyboard.type("1");
    await page.keyboard.press("ArrowUp");

    await expect(segment(root, "day")).toBeFocused();
    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
  });

  test("a click in the box beside the segments focuses the first empty one", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DateInputHarness clearable />);
    await segment(root, "month").click();
    await page.keyboard.type("03");
    const box = root.locator(".gridkit-forms-control");
    const size = await box.boundingBox();

    await box.click({
      position: { x: (size?.width ?? 100) - 4, y: (size?.height ?? 20) / 2 },
    });

    await expect(segment(root, "day")).toBeFocused();
  });

  test("in a right-to-left ar-EG field the day sits on the right", async ({
    mount,
  }) => {
    const root = await mount(
      <DateInputHarness locale="ar-EG" dir="rtl" defaultValue="2026-03-14" />,
    );

    const day = await segment(root, "day").boundingBox();
    const year = await segment(root, "year").boundingBox();

    expect(day?.x).toBeGreaterThan(year?.x ?? Infinity);
  });
});

test.describe("DateInput: west of UTC", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("t is today in the runtime's zone, the day before in UTC", async ({
    mount,
    page,
  }) => {
    // 22:00 on 24 November in Los Angeles.
    await page.clock.install({ time: new Date("2026-11-25T06:00:00Z") });
    const root = await mount(<DateInputHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("t");

    expect(await changes(root)).toEqual(["2026-11-24"]);
  });

  test("a timeZone prop puts today in that zone", async ({ mount, page }) => {
    await page.clock.install({ time: new Date("2026-11-25T06:00:00Z") });
    const root = await mount(<DateInputHarness timeZone="Europe/Berlin" />);
    await segment(root, "month").click();

    await page.keyboard.type("t");

    expect(await changes(root)).toEqual(["2026-11-25"]);
  });
});

test.describe("DateInput: touch", { tag: "@touch" }, () => {
  test("a tap focuses a segment with the numeric keypad", async ({ mount }) => {
    const root = await mount(<DateInputHarness />);

    await segment(root, "day").tap();

    await expect(segment(root, "day")).toBeFocused();
    await expect(segment(root, "day")).toHaveAttribute("inputmode", "numeric");
  });

  test("a tap on the focused day period flips it", async ({ mount }) => {
    const root = await mount(
      <DateInputHarness input="time" locale="en-US" defaultValue="09:30" />,
    );
    const period = segment(root, "AM/PM");
    await period.tap();
    await expect(period).toBeFocused();

    await period.tap();

    expect(
      (await loggedEvents(root)).find((event) => event.name === "onChange"),
    ).toMatchObject({ value: "21:30" });
  });
});

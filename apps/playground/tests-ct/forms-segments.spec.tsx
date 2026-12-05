// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { compose } from "./support/forms/compose";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import SegmentsHarness from "./support/forms/SegmentsHarness";

function segment(root: MountResult, name: string): Locator {
  return root.getByRole("spinbutton", { name: `Date ${name}`, exact: true });
}

function freeText(root: MountResult): Locator {
  return root.getByRole("textbox", { name: "Date", exact: true });
}

/** Each segment's text, in typing order. */
async function segmentTexts(root: MountResult): Promise<string[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

async function value(root: MountResult): Promise<unknown> {
  return JSON.parse((await root.getByTestId("value").textContent()) ?? "null");
}

/** The values `onChange` reported, in order. */
async function changes(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onChange")
    .map((event) => event.value);
}

async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

/** Copies `text` through the "After" field, so a real paste can put it anywhere. */
async function copyText(root: MountResult, page: Page, text: string) {
  const after = root.getByRole("textbox", { name: "After" });
  await after.fill(text);
  await after.selectText();
  await page.keyboard.press("ControlOrMeta+c");
}

test.describe("attachSegments: typing", () => {
  test("types an en-US date month first, moving on by itself", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("3142026");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    await expect(segment(root, "year")).toBeFocused();
    expect(await value(root)).toBe("2026-03-14");
    // A short year is still being typed, so only the full date reads.
    expect(await changes(root)).toEqual(["2026-03-14"]);
    const segments = (await loggedEvents(root))
      .filter((event) => event.name === "onInput")
      .map((event) => event.segment);
    expect(segments).toEqual([
      "month",
      "day",
      "day",
      "year",
      "year",
      "year",
      "year",
    ]);
  });

  test("types a de-DE date day first, separators finishing a segment", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness locale="de-DE" />);
    await segment(root, "day").click();

    await page.keyboard.type("14.3.26");
    await page.keyboard.press("Enter");

    expect(await segmentTexts(root)).toEqual(["14", "03", "2026"]);
    expect(await value(root)).toBe("2026-03-14");
  });

  test("a separator right after moving on does nothing, so 3/14 and 314 both work", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("3/14/2026");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
  });

  test("Backspace removes a digit, then goes back to the segment before", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();
    await page.keyboard.type("0314");
    await expect(segment(root, "year")).toBeFocused();

    await page.keyboard.press("Backspace");
    await expect(segment(root, "day")).toBeFocused();
    await page.keyboard.press("Backspace");

    expect(await segmentTexts(root)).toEqual(["03", "1", ""]);
    await page.keyboard.press("Delete");
    expect(await segmentTexts(root)).toEqual(["03", "", ""]);
  });

  test("leaving pads a segment and pivots a two-digit year, then commits", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();
    await page.keyboard.type("31426");

    await page.keyboard.press("Tab");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    const names = (await loggedEvents(root)).map((event) => event.name);
    expect(names.slice(-3)).toEqual(["onBeforeCommit", "onCommit", "onBlur"]);
  });

  test("an edit onBeforeInput refuses changes nothing", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness refuse="5" />);
    await segment(root, "month").click();
    await page.keyboard.type("1");
    await clearEvents(root);

    await page.keyboard.type("5");

    expect(await segmentTexts(root)).toEqual(["1", "", ""]);
    await expect(eventItems(root)).toHaveText(["onBeforeInput typing"]);
  });
});

test.describe("attachSegments: arrows and steps", () => {
  test("ArrowUp starts an empty segment at today's, and steps wrap", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();

    await page.keyboard.press("ArrowUp");
    expect(await segmentTexts(root)).toEqual(["11", "", ""]);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    expect(await segmentTexts(root)).toEqual(["01", "", ""]);
    await page.keyboard.press("End");
    expect(await segmentTexts(root)).toEqual(["12", "", ""]);

    const step = (await loggedEvents(root)).find(
      (event) => event.name === "onInput",
    );
    expect(step).toMatchObject({ source: "step", inputType: null });
  });

  test("ArrowRight and ArrowLeft move between segments without events", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness defaultValue="2026-03-14" />);
    await segment(root, "month").click();
    await clearEvents(root);

    await page.keyboard.press("ArrowRight");
    await expect(segment(root, "day")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(segment(root, "year")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(segment(root, "day")).toBeFocused();

    await expect(eventItems(root)).toHaveCount(0);
  });

  test("a day steps within its month, and a month step clamps the day", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness defaultValue="2026-01-31" />);
    await segment(root, "day").click();

    await page.keyboard.press("ArrowUp");
    expect(await segmentTexts(root)).toEqual(["01", "01", "2026"]);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowUp");

    expect(await segmentTexts(root)).toEqual(["02", "28", "2026"]);
    expect(await value(root)).toBe("2026-02-28");
  });

  test("in a right-to-left ar-EG field, ArrowLeft moves to the segment on its left", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SegmentsHarness locale="ar-EG" dir="rtl" defaultValue="2026-03-14" />,
    );
    const day = await segment(root, "day").boundingBox();
    const month = await segment(root, "month").boundingBox();
    expect(day?.x).toBeGreaterThan(month?.x ?? Infinity);

    await segment(root, "day").click();
    await page.keyboard.press("ArrowLeft");

    await expect(segment(root, "month")).toBeFocused();
  });

  test("in a right-to-left he-IL field the date stays left to right", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <SegmentsHarness locale="he-IL" dir="rtl" defaultValue="2026-03-14" />,
    );
    const day = await segment(root, "day").boundingBox();
    const month = await segment(root, "month").boundingBox();
    expect(day?.x).toBeLessThan(month?.x ?? -Infinity);

    await segment(root, "day").click();
    await page.keyboard.press("ArrowRight");

    await expect(segment(root, "month")).toBeFocused();
  });

  test("a 12-hour time takes a and p for the day period", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness fields="time" />);
    await segment(root, "hour").click();

    await page.keyboard.type("305p");

    expect(await value(root)).toBe("15:05");
  });
});

test.describe("attachSegments: shortcuts, pastes and input methods", () => {
  test("t applies today at once and the segments return", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("t");

    expect(await segmentTexts(root)).toEqual(["11", "25", "2026"]);
    expect(await value(root)).toBe("2026-11-25");
    await expect(segment(root, "year")).toBeFocused();
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ shortcut: "t" });
  });

  test("a longer shortcut is typed in the free-text box and applied by Enter", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await segment(root, "month").click();

    await page.keyboard.type("+3");
    await expect(freeText(root)).toBeFocused();
    await expect(freeText(root)).toHaveValue("+3");
    await expect(segment(root, "month")).toBeHidden();
    expect(await value(root)).toBe("2026-11-28");

    await page.keyboard.press("Enter");

    await expect(segment(root, "year")).toBeFocused();
    expect(await segmentTexts(root)).toEqual(["11", "28", "2026"]);
  });

  test("Escape in the free-text box goes back to the segments", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness defaultValue="2026-03-14" />);
    await segment(root, "month").click();
    await page.keyboard.type("+");
    await expect(freeText(root)).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(segment(root, "month")).toBeFocused();
    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
  });

  test("with shortcuts off, a letter does nothing", async ({ mount, page }) => {
    const root = await mount(<SegmentsHarness shortcuts={false} />);
    await segment(root, "month").click();

    await page.keyboard.type("t");

    await expect(segment(root, "month")).toBeFocused();
    expect(await segmentTexts(root)).toEqual(["", "", ""]);
  });

  test("a pasted date is read whole; digits that fit go into the segment", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await copyText(root, page, "March 14, 2026");
    await segment(root, "day").click();
    await page.keyboard.press("ControlOrMeta+v");

    expect(await segmentTexts(root)).toEqual(["03", "14", "2026"]);
    const paste = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(paste).toMatchObject({ source: "paste", segment: null });

    await copyText(root, page, "7");
    await segment(root, "month").click();
    await page.keyboard.press("ControlOrMeta+v");
    expect(await segmentTexts(root)).toEqual(["07", "14", "2026"]);

    await copyText(root, page, "no date");
    await segment(root, "month").click();
    await page.keyboard.press("ControlOrMeta+v");
    expect(await segmentTexts(root)).toEqual(["07", "14", "2026"]);
  });

  test("full-width digits from an input method are typed once it ends", async ({
    mount,
    page,
    browserName,
  }) => {
    const root = await mount(<SegmentsHarness locale="ja-JP" />);
    await segment(root, "year").click();

    await compose(
      page,
      browserName,
      segment(root, "year"),
      ["２０"],
      "２０２６",
    );

    expect(await segmentTexts(root)).toEqual(["2026", "", ""]);
  });
});

test.describe("attachSegments: lifecycle", () => {
  test("a value set from code shows in the segments with its value text", async ({
    mount,
  }) => {
    const root = await mount(<SegmentsHarness />);

    await root.getByRole("button", { name: "Set 2026-01-02" }).click();

    expect(await segmentTexts(root)).toEqual(["01", "02", "2026"]);
    await expect(segment(root, "month")).toHaveAttribute("aria-valuenow", "1");
    await expect(segment(root, "month")).toHaveAttribute(
      "aria-valuetext",
      new Intl.DateTimeFormat("en-US", { month: "long" }).format(
        new Date(2026, 0, 1),
      ),
    );
    await expect(segment(root, "day")).toHaveAttribute("aria-valuemax", "31");
  });

  test("detach releases every listener and the controller", async ({
    mount,
    page,
  }) => {
    const root = await mount(<SegmentsHarness />);
    await root.getByRole("button", { name: "Detach" }).click();

    await segment(root, "month").click();
    await page.keyboard.type("3");
    await root.getByRole("button", { name: "Set 2026-01-02" }).click();

    await expect(eventItems(root)).toHaveText([
      "onBeforeChange api",
      "onChange api",
      "onValidate api",
    ]);
    await expect(segment(root, "month")).toHaveValue("3");
  });
});

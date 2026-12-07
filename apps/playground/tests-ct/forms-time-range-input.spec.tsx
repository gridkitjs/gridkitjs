// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DateRangeInputHarness from "./support/forms/DateRangeInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";

function segment(root: MountResult, end: "From" | "To", name: string): Locator {
  return root.getByRole("spinbutton", {
    name: `Trip ${end} ${name}`,
    exact: true,
  });
}

/**
 * Every segment's number, the start's then the end's. Read as numbers,
 * since engines differ on padding an en-GB hour.
 */
async function segmentNumbers(root: MountResult): Promise<number[]> {
  return root
    .locator("input[data-gridkit-forms-segment]")
    .evaluateAll((inputs) =>
      inputs.map((input) => Number((input as HTMLInputElement).value)),
    );
}

async function eventsOf(root: MountResult, name: string) {
  return (await loggedEvents(root)).filter((event) => event.name === name);
}

/** Types `start` and `end` (four digits each) into the two ends. */
async function typeRange(
  root: MountResult,
  page: Page,
  start: string,
  end: string,
): Promise<void> {
  await segment(root, "From", "hour").click();
  await page.keyboard.type(start);
  await page.keyboard.press("Tab");
  await expect(segment(root, "To", "hour")).toBeFocused();
  await page.keyboard.type(end);
}

test.describe("TimeRangeInput: across midnight", () => {
  test("with overnight, 22:00 to 06:00 is one night, marked +1 and read as the next day", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" overnight showSpan />,
    );

    await typeRange(root, page, "2200", "0600");

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "22:00", end: "06:00", overnight: true },
      changedEnd: "end",
      span: 480,
    });
    await expect(root.locator(".gridkit-forms-range-next-day")).toHaveText(
      "+1",
    );
    await expect(root.locator(".gridkit-forms-range-span")).toHaveText(/^8 hr/);
    await expect(segment(root, "To", "hour")).toHaveAccessibleDescription(
      /next day/,
    );

    await root.getByRole("textbox", { name: "Next" }).click();
    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "22:00", end: "06:00", overnight: true },
      trigger: "blur",
    });
  });

  test("with overnight, a range ending at 00:00 ends on the next day", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" overnight />,
    );

    await typeRange(root, page, "1800", "0000");

    expect((await eventsOf(root, "onChange")).at(-1)).toMatchObject({
      value: { start: "18:00", end: "00:00", overnight: true },
      span: 360,
    });
  });

  test("without overnight, 22:00 to 06:00 is swapped on leaving", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" />,
    );

    await typeRange(root, page, "2200", "0600");
    await root.getByRole("textbox", { name: "Next" }).click();

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "06:00", end: "22:00", overnight: false },
    });
    expect(await segmentNumbers(root)).toEqual([6, 0, 22, 0]);
    await expect(root.locator(".gridkit-forms-range-next-day")).toHaveCount(0);
  });

  test('without overnight and with reversed="error", 22:00 to 06:00 is refused', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" reversed="error" />,
    );

    await typeRange(root, page, "2200", "0600");
    await page.keyboard.press("Enter");

    await expect(
      root.getByText("The end comes before the start"),
    ).toBeVisible();
    await expect(segment(root, "To", "hour")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });
});

test.describe("TimeRangeInput: limits", () => {
  test("equal ends hold nothing and are refused", async ({ mount, page }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" />,
    );

    await typeRange(root, page, "0900", "0900");
    await page.keyboard.press("Enter");

    await expect(root.getByText("The range is empty")).toBeVisible();
  });

  test("allowEmpty takes equal ends as a range of no length", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" allowEmpty />,
    );

    await typeRange(root, page, "0900", "0900");
    await page.keyboard.press("Enter");

    expect((await eventsOf(root, "onCommit")).at(-1)).toMatchObject({
      value: { start: "09:00", end: "09:00", overnight: false },
      span: 0,
    });
    await expect(root.getByText("The range is empty")).toHaveCount(0);
  });

  test("min and max bound each end to a window; only the end outside it is marked", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="time"
        locale="en-GB"
        min="08:00"
        max="20:00"
      />,
    );

    await typeRange(root, page, "0700", "1200");
    await page.keyboard.press("Enter");

    await expect(segment(root, "From", "hour")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(segment(root, "To", "hour")).not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(root.getByText(/08:00 or later/)).toBeVisible();
  });

  test("ArrowUp steps the minutes by minuteStep", async ({ mount, page }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="time"
        locale="en-GB"
        minuteStep={15}
        defaultValue={{ start: "09:00", end: "17:00", overnight: false }}
      />,
    );

    await segment(root, "To", "minute").click();
    await page.keyboard.press("ArrowUp");

    expect(await segmentNumbers(root)).toEqual([9, 0, 17, 15]);
  });
});

test.describe("TimeRangeInput: states", () => {
  test("display mode writes the range with its +1", async ({ mount }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="time"
        locale="en-GB"
        mode="display"
        defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
      />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "22:00 – 06:00 +1",
    );
  });

  test("submits each end and the overnight flag under the name", async ({
    mount,
  }) => {
    const root = await mount(
      <DateRangeInputHarness
        input="time"
        locale="en-GB"
        name="shift"
        overnight
        defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
      />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["shift.start", "22:00"],
        ["shift.end", "06:00"],
        ["shift.overnight", "true"],
      ]),
    );
  });

  test("has no picker button", async ({ mount }) => {
    const root = await mount(
      <DateRangeInputHarness input="time" locale="en-GB" />,
    );

    await expect(root.locator(".gridkit-forms-picker-button")).toHaveCount(0);
  });
});

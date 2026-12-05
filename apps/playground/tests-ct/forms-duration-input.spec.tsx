// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import DurationInputHarness from "./support/forms/DurationInputHarness";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("spinbutton", { name: "Time spent" });
}

async function changes(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onChange")
    .map((event) => event.value);
}

/** The last commit logged, with its details. */
async function lastCommit(root: MountResult) {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onCommit")
    .at(-1);
}

/** What `Intl.DurationFormat` writes in the browser, narrow. */
function narrow(
  page: Page,
  duration: Record<string, number>,
  locale = "en-US",
): Promise<string> {
  return page.evaluate(
    ([value, tag]) =>
      new Intl.DurationFormat(tag, { style: "narrow" }).format(value),
    [duration, locale] as const,
  );
}

test.describe("DurationInput: typing", () => {
  test("1h 30m, 1:30, 1.5 and 90m each commit 90 minutes, written in units", async ({
    mount,
    page,
  }) => {
    const written = await narrow(page, { hours: 1, minutes: 30 });
    for (const typed of ["1h 30m", "1:30", "1.5", "90m"]) {
      const root = await mount(<DurationInputHarness />);
      await typeInto(control(root), typed);
      await page.keyboard.press("Enter");

      await expect(control(root)).toHaveValue(written);
      expect(await lastCommit(root)).toMatchObject({
        value: 90,
        trigger: "enter",
        formatted: written,
        minutes: 90,
      });
      await root.unmount();
    }
  });

  test("writes the clock and decimal notations, in the value unit", async ({
    mount,
    page,
  }) => {
    const clock = await mount(<DurationInputHarness notation="clock" />);
    await typeInto(control(clock), "1h 45m");
    await page.keyboard.press("Enter");
    await expect(control(clock)).toHaveValue("1:45");
    await clock.unmount();

    const decimal = await mount(
      <DurationInputHarness notation="decimal" valueUnit="hour" />,
    );
    await typeInto(control(decimal), "90m");
    await page.keyboard.press("Enter");
    await expect(control(decimal)).toHaveValue("1.5");
    expect(await lastCommit(decimal)).toMatchObject({
      value: 1.5,
      minutes: 90,
    });
  });

  test("abc is unreadable and keeps the value", async ({ mount, page }) => {
    const root = await mount(<DurationInputHarness defaultValue={30} />);
    await control(root).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("abc");
    await page.keyboard.press("Enter");

    await expect(control(root)).toHaveAccessibleDescription(
      `Error: Enter a duration such as ${await narrow(page, {
        hours: 1,
        minutes: 30,
      })}`,
    );
    await expect(control(root)).toHaveAttribute("aria-valuenow", "30");
    expect(await changes(root)).toEqual([]);
  });

  test("a negative needs allowNegative", async ({ mount, page }) => {
    const refused = await mount(<DurationInputHarness />);
    await typeInto(control(refused), "-30m");
    await page.keyboard.press("Enter");
    await expect(control(refused)).toHaveAccessibleDescription(
      "Error: Enter a duration of zero or more",
    );
    await refused.unmount();

    const allowed = await mount(<DurationInputHarness allowNegative />);
    await typeInto(control(allowed), "-30m");
    await page.keyboard.press("Enter");
    expect(await lastCommit(allowed)).toMatchObject({ value: -30 });
  });
});

test.describe("DurationInput: steps and limits", () => {
  test("the arrows step by 15 minutes and PageUp by an hour, reporting onStep", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DurationInputHarness defaultValue={30} />);
    await control(root).click();

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("PageUp");
    await page.keyboard.press("ArrowDown");

    expect(await changes(root)).toEqual([45, 105, 90]);
    const steps = (await loggedEvents(root)).filter(
      (event) => event.name === "onStep",
    );
    expect(steps[0]).toMatchObject({
      direction: "up",
      size: "step",
      via: "key",
      value: 45,
      previousValue: 30,
    });
    expect(steps[1]).toMatchObject({ size: "large", value: 105 });
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ source: "step" });
    await expect(control(root)).toHaveValue(
      await narrow(page, { hours: 1, minutes: 30 }),
    );
  });

  test("a step never goes below zero, nor past min and max; Home and End go to them", async ({
    mount,
    page,
  }) => {
    const root = await mount(<DurationInputHarness defaultValue={0} />);
    await control(root).click();
    await page.keyboard.press("ArrowDown");
    expect(await changes(root)).toEqual([]);
    await root.unmount();

    const limited = await mount(
      <DurationInputHarness defaultValue={60} min={30} max={120} />,
    );
    await control(limited).click();
    await page.keyboard.press("End");
    await page.keyboard.press("PageUp");
    await page.keyboard.press("Home");
    expect(await changes(limited)).toEqual([120, 30]);
  });

  test("min and max show their messages, written as the field writes durations", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <DurationInputHarness notation="clock" min={15} max={480} />,
    );
    await typeInto(control(root), "10m");
    await page.keyboard.press("Enter");
    await expect(control(root)).toHaveAccessibleDescription(
      "Error: Enter 0:15 or more",
    );

    await control(root).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("9h");
    await page.keyboard.press("Enter");
    await expect(control(root)).toHaveAccessibleDescription(
      "Error: Enter 8:00 or less",
    );
  });
});

test.describe("DurationInput: value and states", () => {
  test("is a spinbutton with the value and its text", async ({ mount }) => {
    const root = await mount(
      <DurationInputHarness notation="clock" defaultValue={90} max={600} />,
    );

    await expect(control(root)).toHaveAttribute("aria-valuenow", "90");
    await expect(control(root)).toHaveAttribute("aria-valuetext", "1:30");
    await expect(control(root)).toHaveAttribute("aria-valuemax", "600");
    await expect(control(root)).toHaveAttribute("inputmode", "text");
  });

  test("submits the number through its hidden input", async ({ mount }) => {
    const root = await mount(
      <DurationInputHarness name="spent" defaultValue={90} />,
    );

    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText('[["spent","90"]]');
  });

  test("display mode shows the duration as text", async ({ mount, page }) => {
    const root = await mount(
      <DurationInputHarness mode="display" defaultValue={135} />,
    );

    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      await narrow(page, { hours: 2, minutes: 15 }),
    );
    await expect(root.getByRole("spinbutton")).toHaveCount(0);
  });
});

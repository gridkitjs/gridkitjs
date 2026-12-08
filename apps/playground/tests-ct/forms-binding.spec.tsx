// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import BindingHarness, {
  type BoundKind,
} from "./support/formLibraries/BindingHarness";
import { typeInto } from "./support/forms/typeInto";

function status(root: MountResult, name: string) {
  return root.getByRole("status", { name, exact: true });
}

function button(root: MountResult, name: string) {
  return root.getByRole("button", { name, exact: true });
}

/** The bound input's typed control: a number is a spinbutton, a lookup a combobox. */
function control(root: MountResult, kind: BoundKind = "text") {
  const role =
    kind === "number"
      ? "spinbutton"
      : kind === "lookup"
        ? "combobox"
        : "textbox";
  return root.getByRole(role, { name: "Bound", exact: true });
}

function segment(root: MountResult, name: string) {
  return root.getByRole("spinbutton", { name, exact: true });
}

/** A message the input shows under it. */
function message(root: MountResult, text: string) {
  return root.locator(".gridkit-forms-message-text").filter({ hasText: text });
}

/** Writes the handle's `getError()` and the validity a plain form reads, and returns both. */
async function readError(root: MountResult): Promise<[string, string]> {
  await button(root, "Read").click();
  return [
    (await status(root, "Error").textContent()) ?? "",
    (await status(root, "Validity").textContent()) ?? "",
  ];
}

async function expectErrorMatchesValidity(
  root: MountResult,
  invalid: boolean,
): Promise<string> {
  const [error, validity] = await readError(root);
  expect(error).toBe(validity);
  if (invalid) {
    expect(error).not.toBe("null");
  } else {
    expect(error).toBe("null");
  }
  return error;
}

/** Types a date's digits from one segment on, as a user does. */
async function typeDate(page: Page, first: Locator, digits: string) {
  await first.click();
  await page.keyboard.type(digits);
}

test.describe("getError matches the validity a plain form reads", () => {
  const kinds: readonly BoundKind[] = [
    "text",
    "number",
    "mask",
    "date",
    "dateRange",
    "select",
    "multipleSelect",
    "choiceGroup",
    "toggleGroup",
    "checkbox",
    "file",
    "lookup",
  ];
  for (const kind of kinds) {
    test(`${kind}: required and empty, then valid`, async ({ mount }) => {
      const root = await mount(<BindingHarness kind={kind} required />);
      await expectErrorMatchesValidity(root, true);

      if (kind === "file") {
        await root.locator('input[type="file"]').setInputFiles({
          name: "a.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("a"),
        });
      } else {
        await button(root, "Push").click();
      }
      await expectErrorMatchesValidity(root, false);
    });
  }

  test("number: unreadable text, then below its minimum", async ({ mount }) => {
    const root = await mount(<BindingHarness kind="number" />);
    await typeInto(control(root, "number"), "12,3,4");
    await expectErrorMatchesValidity(root, true);

    await control(root, "number").fill("");
    await typeInto(control(root, "number"), "3");
    await control(root, "number").press("Tab");
    await expectErrorMatchesValidity(root, true);
  });

  test("mask: text that does not fill the mask", async ({ mount }) => {
    const root = await mount(<BindingHarness kind="mask" />);
    await typeInto(control(root, "mask"), "12");
    await control(root, "mask").press("Tab");
    await expectErrorMatchesValidity(root, true);
  });

  test("date: an unfinished date, then one before its minimum", async ({
    mount,
    page,
  }) => {
    const root = await mount(<BindingHarness kind="date" />);
    await typeDate(page, segment(root, "Bound month"), "0102");
    await button(root, "Read").focus();
    await expectErrorMatchesValidity(root, true);

    await typeDate(page, segment(root, "Bound year"), "2025");
    await button(root, "Read").focus();
    await expectErrorMatchesValidity(root, true);
  });

  test("date range: an end before its minimum", async ({ mount, page }) => {
    const root = await mount(<BindingHarness kind="dateRange" />);
    await typeDate(page, segment(root, "Bound From month"), "01022025");
    await page.keyboard.press("Tab");
    await page.keyboard.type("01052026");
    await button(root, "Read").focus();
    await expectErrorMatchesValidity(root, true);
  });

  test("lookup: a code no record has", async ({ mount }) => {
    const root = await mount(<BindingHarness kind="lookup" />);
    await typeInto(control(root, "lookup"), "ZZZ");
    await control(root, "lookup").press("Tab");
    await expectErrorMatchesValidity(root, true);
  });
});

test.describe("useFieldBinding", () => {
  test("hands the library each change, and shows a value it sets without an event", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="text" />);
    await typeInto(control(root), "ab");
    await expect(status(root, "Value")).toHaveText('"ab"');
    await control(root).press("Tab");
    const events = (await status(root, "Events").textContent()) ?? "";
    expect(events).toContain("onChange");

    await button(root, "Push").click();
    await expect(control(root)).toHaveValue("pushed");
    await expect(status(root, "Value")).toHaveText('"pushed"');
    await expect(status(root, "Events")).toHaveText(events);
  });

  test('with updateOn="commit", hands the library the value on commit, keeping steps taken before it', async ({
    mount,
  }) => {
    const root = await mount(
      <BindingHarness kind="number" updateOn="commit" />,
    );
    await typeInto(control(root, "number"), "12");
    await control(root, "number").press("ArrowUp");
    await control(root, "number").press("ArrowUp");
    await expect(control(root, "number")).toHaveValue("14");
    await expect(status(root, "Value")).toHaveText("null");

    await control(root, "number").press("Tab");
    await expect(status(root, "Value")).toHaveText("14");
    await expect(control(root, "number")).toHaveValue("14");
  });

  test("the input's own error refuses the library's submit until it is fixed", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="number" />);
    await typeInto(control(root, "number"), "12,3,4");
    await button(root, "Submit").click();
    await expect(status(root, "Submitted")).toHaveText("");

    await control(root, "number").fill("");
    await typeInto(control(root, "number"), "12");
    await button(root, "Submit").click();
    await expect(status(root, "Submitted")).toHaveText("12");
  });

  test("restarts the input when the library resets the field, dropping its text and messages with no event", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="number" />);
    await typeInto(control(root, "number"), "12,3,4");
    await control(root, "number").press("Tab");
    const error = await expectErrorMatchesValidity(root, true);
    await expect(message(root, error)).toBeVisible();
    const events = (await status(root, "Events").textContent()) ?? "";

    await button(root, "Reset").click();
    await expect(control(root, "number")).toHaveValue("");
    await expect(message(root, error)).toHaveCount(0);
    await expect(status(root, "Events")).toHaveText(events);
    await expectErrorMatchesValidity(root, false);
  });

  test("shows the input's own error once the library holds it, whatever the input's timing", async ({
    mount,
  }) => {
    const root = await mount(
      <BindingHarness kind="number" showMessages="submit" />,
    );
    await typeInto(control(root, "number"), "12,3,4");
    await control(root, "number").press("Tab");
    const error = await expectErrorMatchesValidity(root, true);
    await expect(message(root, error)).toHaveCount(0);

    await button(root, "Submit").click();
    await expect(message(root, error)).toBeVisible();
  });

  test("shows the library's error, held back while the input holds its own", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="number" />);
    await button(root, "Library error").click();
    await expect(message(root, "Taken by the library")).toBeVisible();
    await expect(control(root, "number")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await typeInto(control(root, "number"), "12,3,4");
    await control(root, "number").press("Tab");
    const error = await expectErrorMatchesValidity(root, true);
    await expect(message(root, error)).toBeVisible();
    await expect(message(root, "Taken by the library")).toHaveCount(0);
  });

  test("marks the input invalid for a library error with no text", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="text" />);
    await expect(control(root)).not.toHaveAttribute("aria-invalid", "true");
    await button(root, "Textless error").click();
    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
  });

  test('with errorTiming="showMessages", shows the library\'s error when the input would show its own', async ({
    mount,
  }) => {
    const root = await mount(
      <BindingHarness kind="text" errorTiming="showMessages" />,
    );
    await button(root, "Library error").click();
    await expect(message(root, "Taken by the library")).toHaveCount(0);

    await control(root).focus();
    await control(root).press("Tab");
    await expect(message(root, "Taken by the library")).toBeVisible();
  });

  test("a library rule refuses the submit and shows its error", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="text" libraryRequired />);
    await button(root, "Submit").click();
    await expect(status(root, "Submitted")).toHaveText("");
    await expect(message(root, "Enter a value")).toBeVisible();

    await typeInto(control(root), "a");
    await button(root, "Submit").click();
    await expect(status(root, "Submitted")).toHaveText('"a"');
  });

  test("keeps the input's own disabled, set before the bound props, when the library sets none", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="text" disabled />);
    await expect(control(root)).toBeDisabled();
  });

  test("the handle's focus opens a collapsed section around the input", async ({
    mount,
  }) => {
    const root = await mount(<BindingHarness kind="text" collapsed />);
    await expect(control(root)).toBeHidden();

    await button(root, "Focus").click();
    await expect(control(root)).toBeVisible();
    await expect(control(root)).toBeFocused();
  });
});

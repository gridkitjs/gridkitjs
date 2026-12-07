// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { loggedEvents } from "./support/forms/loggedEvents";
import MultiLookupHarness from "./support/forms/MultiLookupHarness";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Recipients" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Recipients" });
}

function chips(root: MountResult): Locator {
  return root.getByRole("list", { name: "Chosen" }).getByRole("listitem");
}

async function submittedValues(root: MountResult): Promise<string[]> {
  return root
    .locator('input[type="hidden"][name="recipients"]')
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

function messageText(root: MountResult): Locator {
  return root.locator(".gridkit-forms-message-text");
}

function lookup(root: MountResult): Locator {
  return root.locator(".gridkit-forms-lookup");
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

test.describe("Lookup, several values", () => {
  test("Enter on a code adds its record as a chip with its description, and empties the query", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiLookupHarness defaultValue={[3]} />);
    await typeInto(control(root), "c-0012");
    await page.keyboard.press("Enter");

    await expect(chips(root)).toHaveText([
      "C-0003Cedar Trading DOO",
      "C-0012Lumen Trading LLC",
    ]);
    await expect(
      chips(root).nth(1).locator(".gridkit-forms-lookup-chip-description"),
    ).toHaveText("Lumen Trading LLC");
    await expect(control(root)).toHaveValue("");
    await expect(control(root)).toBeFocused();
    expect(await submittedValues(root)).toEqual(["3", "12"]);
    await expect(root.getByTestId("submitted")).toHaveText("");
    const events = await loggedEvents(root);
    expect(events.find((event) => event.name === "onChange")).toMatchObject({
      value: [3, 12],
      source: "typing",
      match: "exact",
    });
    expect(events.find((event) => event.name === "onCommit")).toMatchObject({
      value: [3, 12],
      trigger: "enter",
    });
  });

  test("Tab on a code adds its record before focus moves on", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiLookupHarness />);
    await typeInto(control(root), "C-0007");
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("After")).toBeFocused();
    expect(await submittedValues(root)).toEqual(["7"]);
    const names = (await loggedEvents(root))
      .map((event) => event.name)
      .filter((name) => name !== "onValidate");
    expect(names.slice(names.indexOf("onChange"))).toEqual([
      "onChange",
      "onCommit",
      "onBlur",
    ]);
    const commit = (await loggedEvents(root)).find(
      (event) => event.name === "onCommit",
    );
    expect(commit).toMatchObject({ value: [7], trigger: "tab" });
  });

  test("a query no record has stays, says so, refuses a submit, and editing it clears the error", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiLookupHarness defaultValue={[3]} />);
    await typeInto(control(root), "C-9999");
    await page.keyboard.press("Enter");

    await expect(control(root)).toHaveValue("C-9999");
    await expect(messageText(root)).toHaveText(
      "No record has the code “C-9999”",
    );
    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
    expect(await submittedValues(root)).toEqual(["3"]);

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(control(root)).toBeFocused();
    await expect(root.getByTestId("submitted")).toHaveText("");

    await page.keyboard.press("Backspace");
    await expect(messageText(root)).toHaveCount(0);
    await expect(control(root)).not.toHaveAttribute("aria-invalid", "true");
  });

  test("Tab with a slow answer moves on at once, and the key is added after onBlur", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiLookupHarness source={{ delay: 400 }} />);
    await control(root).focus();
    await page.keyboard.type("C-0042");
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("After")).toBeFocused();
    await expect(lookup(root)).toHaveClass(/is-checking/);
    await expect(chips(root)).toHaveText(["C-0042Balkan Logistics LLC"]);
    await expect(lookup(root)).not.toHaveClass(/is-checking/);
    await expect(control(root)).toHaveValue("");
    expect(await submittedValues(root)).toEqual(["42"]);
    const events = (await loggedEvents(root)).filter(
      (event) => event.name !== "onValidate",
    );
    const names = events.map((event) => event.name);
    expect(names.slice(names.indexOf("onBlur"))).toEqual([
      "onBlur",
      "onChange",
      "onCommit",
    ]);
    expect(events.findLast((event) => event.name === "onCommit")).toMatchObject(
      {
        value: [42],
        trigger: "blur",
      },
    );
  });

  test("a suggestion chosen with the keys is added, and the query emptied", async ({
    mount,
    page,
  }) => {
    const root = await mount(<MultiLookupHarness />);
    await typeInto(control(root), "C-001");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(chips(root)).toHaveText(["C-0010Juniper Trading SA"]);
    await expect(control(root)).toHaveValue("");
    await page.keyboard.press("Tab");
    await expect(messageText(root)).toHaveCount(0);
    expect(await submittedValues(root)).toEqual(["10"]);
  });

  test("a chip's remove button removes its record", async ({ mount }) => {
    const root = await mount(<MultiLookupHarness defaultValue={[3, 12]} />);
    await root.getByRole("button", { name: "Remove C-0003" }).click();

    await expect(chips(root)).toHaveText(["C-0012Lumen Trading LLC"]);
    expect(await submittedValues(root)).toEqual(["12"]);
  });

  test("with maxCount reached, a code is not added and the limit is announced", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiLookupHarness defaultValue={[1, 2]} maxCount={2} />,
    );
    await typeInto(control(root), "C-0003");
    await page.keyboard.press("Enter");

    await expect(announcement(root)).toHaveText("Up to 2 choices");
    await expect(control(root)).toHaveValue("C-0003");
    expect(await submittedValues(root)).toEqual(["1", "2"]);
  });

  test("read-only, the chips show without remove buttons and nothing opens", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <MultiLookupHarness defaultValue={[3, 12]} readOnly />,
    );
    await control(root).focus();
    await page.keyboard.press("ArrowDown");

    await expect(chips(root)).toHaveCount(2);
    await expect(root.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
    await expect(listbox(page)).toHaveCount(0);
  });
});

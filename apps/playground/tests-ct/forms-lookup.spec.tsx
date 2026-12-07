// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupHarness from "./support/forms/LookupHarness";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Customer" });
}

function hiddenValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="customer"]');
}

function description(root: MountResult, index: number): Locator {
  return root.locator(".gridkit-forms-lookup-description-value").nth(index);
}

function messageText(root: MountResult): Locator {
  return root.locator(".gridkit-forms-message-text");
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

function submitted(root: MountResult): Locator {
  return root.getByTestId("submitted");
}

function lookup(root: MountResult): Locator {
  return root.locator(".gridkit-forms-lookup");
}

test.describe("Lookup, typing a code", () => {
  test("Enter on an exact code chooses its record, and the descriptions show it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness descriptions />);
    await typeInto(control(root), "C-0012");
    await page.keyboard.press("Enter");

    await expect(hiddenValue(root)).toHaveValue("12");
    await expect(control(root)).toHaveValue("C-0012");
    await expect(control(root)).toBeFocused();
    await expect(description(root, 0)).toHaveText("Lumen Trading LLC");
    await expect(description(root, 1)).toHaveText("Thessaloniki");
    await expect(control(root)).toHaveAccessibleDescription(
      /Lumen Trading LLC/,
    );
    await expect(submitted(root)).toHaveText("");
    const events = await loggedEvents(root);
    const change = events.find((event) => event.name === "onChange");
    expect(change).toMatchObject({
      value: 12,
      previousValue: null,
      text: "C-0012",
      source: "typing",
      match: "exact",
    });
    expect(events.find((event) => event.name === "onCommit")).toMatchObject({
      value: 12,
      trigger: "enter",
    });
  });

  test("Tab on an exact code chooses its record and moves on", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "c-0007");
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("After")).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("7");
    await expect(control(root)).toHaveValue("C-0007");
    const names = (await loggedEvents(root)).map((event) => event.name);
    expect(names.slice(names.indexOf("onChange"))).toEqual([
      "onChange",
      "onCommit",
      "onBlur",
    ]);
  });

  test("a code the loaded list holds is answered from it, with no request", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness source={{ delay: 50, pageSize: 50 }} />,
    );
    await typeInto(control(root), "C-00");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.type("12");
    await expect(requests(root).last()).toHaveText('answer "C-0012" 0');
    const before = await requests(root).count();

    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("12");
    await expect(requests(root)).toHaveCount(before);
  });

  test("a code no loaded page holds is checked with matchCode, and Tab waits for the answer", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness source={{ delay: 400 }} />);
    await control(root).focus();
    await page.keyboard.type("C-0042");
    await page.keyboard.press("Tab");

    await expect(lookup(root)).toHaveClass(/is-checking/);
    await expect(control(root)).toHaveAttribute("aria-busy", "true");
    await expect(root.getByLabel("After")).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("42");
    await expect(lookup(root)).not.toHaveClass(/is-checking/);
    await expect(requests(root)).toContainText([
      'matchCode "C-0042"',
      'answer "C-0042"',
    ]);
    const events = await loggedEvents(root);
    expect(events.find((event) => event.name === "onChange")).toMatchObject({
      value: 42,
      source: "typing",
      match: "exact",
    });
  });

  test("typing again while a code is checked drops the check", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness source={{ delay: 600 }} />);
    await control(root).focus();
    await page.keyboard.type("C-0042");
    await page.keyboard.press("Enter");
    await expect(requests(root)).toContainText(['matchCode "C-0042"']);

    await page.keyboard.type("1");
    await expect(requests(root)).toContainText(['abort "C-0042"']);
    await expect(lookup(root)).not.toHaveClass(/is-checking/);
    await page.keyboard.press("Enter");
    await expect(messageText(root)).toHaveText(
      "No record has the code “C-00421”",
    );
    await expect(hiddenValue(root)).toHaveValue("");
  });

  test("a code no record has keeps its text, says so once left, and refuses a submit", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-9999");
    await page.keyboard.press("Tab");

    await expect(control(root)).toHaveValue("C-9999");
    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
    await expect(messageText(root)).toHaveText(
      "No record has the code “C-9999”",
    );
    await expect(hiddenValue(root)).toHaveValue("");

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(control(root)).toBeFocused();
    await expect(submitted(root)).toHaveText("");
  });

  test('with showMessages="submit", a code no record has says so only on a submit', async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness showMessages="submit" />);
    await typeInto(control(root), "C-9999");
    await page.keyboard.press("Tab");
    await expect(messageText(root)).toHaveCount(0);

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(messageText(root)).toHaveText(
      "No record has the code “C-9999”",
    );
    await expect(submitted(root)).toHaveText("");
  });

  test("a submit while the code is checked is refused", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness source={{ delay: 800 }} />);
    await control(root).focus();
    await page.keyboard.type("C-0042");
    await page.keyboard.press("Enter");
    await expect(lookup(root)).toHaveClass(/is-checking/);

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(submitted(root)).toHaveText("");
    await expect(hiddenValue(root)).toHaveValue("42");
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(submitted(root)).toHaveText('[["customer","42"]]');
  });

  test("Enter on a code several records have opens them to choose from", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness source={{ delay: 50 }} />);
    await control(root).focus();
    await page.keyboard.type("x-100");
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(2);
    await expect(hiddenValue(root)).toHaveValue("");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(listbox(page)).toBeHidden();
    await expect(hiddenValue(root)).toHaveValue("502");
    await expect(control(root)).toHaveValue("x-100");
  });

  test("Enter on part of a code opens the records it starts", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-001");
    await page.keyboard.press("Escape");
    await expect(listbox(page)).toBeHidden();
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toBeVisible();
    await expect(page.getByRole("option", { name: /^C-0010/ })).toBeVisible();
    await expect(control(root)).toHaveValue("C-001");
    await expect(hiddenValue(root)).toHaveValue("");
    await expect(submitted(root)).toHaveText("");
  });

  test("Escape puts the chosen record's code back", async ({ mount, page }) => {
    const root = await mount(<LookupHarness defaultValue={3} descriptions />);
    await expect(control(root)).toHaveValue("C-0003");
    await expect(description(root, 0)).toHaveText("Cedar Trading DOO");
    await control(root).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("C-00");
    await expect(lookup(root)).toHaveClass(/is-pending/);
    await expect(description(root, 0)).toHaveText("");

    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(control(root)).toHaveValue("C-0003");
    await expect(description(root, 0)).toHaveText("Cedar Trading DOO");
    await expect(hiddenValue(root)).toHaveValue("3");
  });

  test("Enter on a code already read submits the form", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-0012");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("12");
    await expect(submitted(root)).toHaveText("");

    await page.keyboard.press("Enter");
    await expect(submitted(root)).toHaveText('[["customer","12"]]');
  });

  test("the clear button empties the field", async ({ mount }) => {
    const root = await mount(
      <LookupHarness defaultValue={3} clearable descriptions />,
    );
    await root.getByRole("button", { name: "Clear", exact: true }).click();

    await expect(control(root)).toHaveValue("");
    await expect(hiddenValue(root)).toHaveValue("");
    await expect(description(root, 0)).toHaveText("");
  });

  test("a required lookup left empty says so", async ({ mount, page }) => {
    const root = await mount(<LookupHarness required />);
    await control(root).focus();
    await page.keyboard.press("Tab");
    await root.getByRole("button", { name: "Submit" }).click();

    await expect(control(root)).toHaveAttribute("aria-invalid", "true");
    await expect(submitted(root)).toHaveText("");
  });
});

test.describe("Lookup, states", () => {
  test("display mode shows the code and the descriptions as text", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness defaultValue={3} descriptions mode="display" />,
    );

    await expect(root.getByRole("combobox")).toHaveCount(0);
    await expect(root.locator(".gridkit-forms-display-value")).toHaveText(
      "C-0003",
    );
    await expect(description(root, 0)).toHaveText("Cedar Trading DOO");
    await expect(lookup(root)).toHaveClass(/is-display/);
    await expect(hiddenValue(root)).toHaveValue("3");
  });

  test("read-only, the code can be focused but not typed over, and nothing opens", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness defaultValue={3} clearable readOnly />,
    );
    await control(root).focus();
    await page.keyboard.type("C-00");
    await page.keyboard.press("ArrowDown");

    await expect(control(root)).toHaveValue("C-0003");
    await expect(listbox(page)).toHaveCount(0);
    await expect(
      root.getByRole("button", { name: "Clear", exact: true }),
    ).toHaveCount(0);
    await expect(hiddenValue(root)).toHaveValue("3");
  });

  test("disabled, the code is off and a required lookup is not validated", async ({
    mount,
  }) => {
    const root = await mount(<LookupHarness required disabled />);

    await expect(control(root)).toBeDisabled();
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(submitted(root)).toHaveText("[]");
    await expect(control(root)).not.toHaveAttribute("aria-invalid", "true");
  });

  test("a value whose record is not loaded shows its key while it loads, then the record", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        source={{ delay: 400 }}
        defaultValue={42}
        knownValue={false}
        descriptions
      />,
    );

    await expect(lookup(root)).toHaveClass(/is-resolving/);
    await expect(control(root)).toHaveAttribute("aria-busy", "true");
    await expect(control(root)).toHaveValue("42");
    await expect(description(root, 0)).toHaveText("Loading…");

    await expect(control(root)).toHaveValue("C-0042");
    await expect(lookup(root)).not.toHaveClass(/is-resolving/);
    await expect(control(root)).not.toHaveAttribute("aria-busy", "true");
    await expect(description(root, 0)).toHaveText("Balkan Logistics LLC");
    await expect(requests(root)).toContainText(["resolve 42", "answer 42"]);
  });

  test("a value whose record the source no longer has keeps its key, with a warning", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        source={{ delay: 50 }}
        defaultValue={9999}
        knownValue={false}
        descriptions
        showMessages="always"
      />,
    );

    await expect(requests(root)).toContainText(["answer 9999"]);
    await expect(messageText(root)).toHaveText("“9999” is no longer available");
    await expect(control(root)).toHaveValue("9999");
    await expect(lookup(root)).not.toHaveClass(/is-resolving/);
    await expect(description(root, 0)).toHaveText("");

    await root.getByRole("button", { name: "Submit" }).click();
    await expect(submitted(root)).toHaveText('[["customer","9999"]]');
  });

  test("right to left, the descriptions follow the code to its left", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness defaultValue={3} descriptions dir="rtl" />,
    );
    const box = await lookup(root)
      .locator(".gridkit-forms-control")
      .boundingBox();
    const descriptions = await root
      .locator(".gridkit-forms-lookup-descriptions")
      .boundingBox();
    expect(box).not.toBeNull();
    expect(descriptions).not.toBeNull();
    expect((descriptions?.x ?? 0) + (descriptions?.width ?? 0)).toBeLessThan(
      (box?.x ?? 0) + 1,
    );

    await control(root).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("C-0012");
    await page.keyboard.press("Enter");
    await expect(hiddenValue(root)).toHaveValue("12");
    await expect(description(root, 0)).toHaveText("Lumen Trading LLC");
  });
});

/** The top, bottom and height of `locator`'s box, rounded. */
async function edges(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  const top = box?.y ?? 0;
  const height = box?.height ?? 0;
  return {
    top: Math.round(top),
    bottom: Math.round(top + height),
    middle: Math.round(top + height / 2),
    left: Math.round(box?.x ?? 0),
    right: Math.round((box?.x ?? 0) + (box?.width ?? 0)),
    height: Math.round(height),
  };
}

function codeBox(root: MountResult): Locator {
  return lookup(root).locator(".gridkit-forms-control").first();
}

function descriptionLabel(root: MountResult, index: number): Locator {
  return root.locator(".gridkit-forms-lookup-description-label").nth(index);
}

test.describe("Lookup, descriptions as fields", () => {
  for (const density of ["compact", "standard", "comfortable"] as const) {
    test(`each box is as tall as the code box and level with it, its label above it, ${density}`, async ({
      mount,
    }) => {
      const root = await mount(
        <LookupHarness
          defaultValue={3}
          descriptions
          descriptionAppearance="field"
          density={density}
        />,
      );
      await expect(lookup(root)).toHaveClass(/is-description-field/);
      const code = await edges(codeBox(root));
      for (const index of [0, 1]) {
        const value = await edges(description(root, index));
        expect(value.height).toBe(code.height);
        expect(value.top).toBe(code.top);
        expect(
          (await edges(descriptionLabel(root, index))).bottom,
        ).toBeLessThanOrEqual(value.top);
      }
      await expect(description(root, 0)).toHaveCSS("border-top-style", "solid");
    });
  }

  test("the text look keeps the descriptions as plain text", async ({
    mount,
  }) => {
    const root = await mount(<LookupHarness defaultValue={3} descriptions />);

    await expect(lookup(root)).not.toHaveClass(/is-description-field/);
    await expect(description(root, 0)).toHaveCSS("border-top-width", "0px");
  });

  test("under a floating label, each label sits on its box's top border", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
        labelPosition="floating"
      />,
    );
    const code = await edges(codeBox(root));
    const value = await edges(description(root, 0));
    const label = await edges(descriptionLabel(root, 0));

    expect(value.top).toBe(code.top);
    expect(Math.abs(label.middle - value.top)).toBeLessThanOrEqual(1);
    expect(label.left).toBeGreaterThan(value.left);
  });

  test("under a floating label raised above the box, each label sits above its box", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
        labelPosition="floating"
        floatingAbove
      />,
    );
    const code = await edges(codeBox(root));
    const value = await edges(description(root, 0));
    const label = await edges(descriptionLabel(root, 0));

    expect(value.top).toBe(code.top);
    expect(label.bottom).toBeLessThanOrEqual(value.top);
  });

  test("right to left under a floating label, each label starts at its box's right", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
        labelPosition="floating"
        dir="rtl"
      />,
    );
    const value = await edges(description(root, 0));
    const label = await edges(descriptionLabel(root, 0));

    expect(label.right).toBeLessThan(value.right);
    expect(value.right - label.right).toBeLessThan(16);
  });

  test("the boxes are text, not controls: they take no focus and describe the code", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
      />,
    );
    await control(root).focus();
    await page.keyboard.press("Tab");

    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    await expect(
      root.locator(".gridkit-forms-lookup-descriptions input"),
    ).toHaveCount(0);
    await expect(control(root)).toHaveAccessibleDescription(
      /Cedar Trading DOO/,
    );
  });

  test("a box shows Loading… while the record loads, and display mode draws no boxes", async ({
    mount,
  }) => {
    const root = await mount(
      <LookupHarness
        source={{ delay: 400 }}
        defaultValue={42}
        knownValue={false}
        descriptions
        descriptionAppearance="field"
      />,
    );
    await expect(description(root, 0)).toHaveText("Loading…");
    expect((await edges(description(root, 0))).height).toBe(
      (await edges(codeBox(root))).height,
    );
    await expect(description(root, 0)).toHaveText("Balkan Logistics LLC");

    await root.unmount();
    const shown = await mount(
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
        mode="display"
      />,
    );
    await expect(description(shown, 0)).toHaveCSS("border-top-width", "0px");
  });
});

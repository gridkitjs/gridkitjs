// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { LabelPosition } from "@gridkitjs/forms";
import { expect, test } from "./support/coverage";
import FieldHarness from "./support/forms/FieldHarness";
import MessageTimingHarness from "./support/forms/MessageTimingHarness";
import { floatingLabelPlace } from "./support/forms/floatingLabel";
import OwnInputField from "./support/forms/OwnInputField";

function field(root: MountResult) {
  return root.locator(".gridkit-forms-field");
}

function email(root: MountResult) {
  return root.getByRole("textbox", { name: "Email" });
}

/** The label's scale, from its transform: 0.75 once a floating label rises. */
async function labelScale(root: MountResult): Promise<number> {
  return root.locator(".gridkit-forms-field-label").evaluate((label) => {
    const { transform } = getComputedStyle(label);
    return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
  });
}

const POSITIONS: readonly LabelPosition[] = [
  "top",
  "floating",
  "start",
  "hidden",
];

test.describe("Field labels", () => {
  for (const labelPosition of POSITIONS) {
    test(`names and describes its input with the label ${labelPosition}`, async ({
      mount,
    }) => {
      const root = await mount(
        <FieldHarness
          labelPosition={labelPosition}
          description="Your work address"
        />,
      );
      await expect(email(root)).toHaveAccessibleName("Email");
      await expect(email(root)).toHaveAccessibleDescription(
        "Your work address",
      );
      await expect(field(root)).toHaveClass(
        new RegExp(`\\bis-label-${labelPosition}\\b`),
      );
    });
  }

  test("puts a start label beside the control, in a column of labelWidth", async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness labelPosition="start" labelWidth="12rem" />,
    );
    const label = await root
      .locator(".gridkit-forms-field-label")
      .boundingBox();
    const control = await email(root).boundingBox();
    expect(label).not.toBeNull();
    expect(control).not.toBeNull();
    if (label === null || control === null) {
      return;
    }
    // 12rem plus the column gap of three spacing units.
    expect(Math.round(control.x - label.x)).toBe(12 * 16 + 12);
  });

  test("keeps a hidden label out of sight", async ({ mount }) => {
    const root = await mount(<FieldHarness labelPosition="hidden" />);
    const label = await root
      .locator(".gridkit-forms-field-label")
      .boundingBox();
    expect(label?.width).toBeLessThanOrEqual(1);
  });

  test("text for screen readers deep in a scroll container stays where it cannot stretch the page", async ({
    mount,
    page,
  }) => {
    await mount(
      <div style={{ height: 200, overflow: "auto" }}>
        <div style={{ height: 3000 }} />
        <FieldHarness
          labelPosition="hidden"
          message={{ text: "Required", severity: "error" }}
        />
      </div>,
    );

    await expect(page.getByText("Required")).toBeVisible();
    // Hidden text whose containing block is the page, left at its place
    // 3000px down the scroller, can stretch the page that far.
    const bottoms = await page.evaluate(() =>
      [...document.querySelectorAll(".gridkit-forms-sr-only")].map(
        (element) => element.getBoundingClientRect().bottom,
      ),
    );

    expect(bottoms.length).toBeGreaterThan(0);
    for (const bottom of bottoms) {
      expect(bottom).toBeLessThanOrEqual(200);
    }
  });

  test("marks a required label with an asterisk the name leaves out, and an optional one in words", async ({
    mount,
  }) => {
    const required = await mount(<FieldHarness required />);
    await expect(email(required)).toHaveAccessibleName("Email");
    await expect(email(required)).toHaveAttribute("aria-required", "true");
    await expect(required.locator(".gridkit-forms-field-required")).toHaveText(
      "*",
    );
    await required.unmount();

    const optional = await mount(
      <FieldHarness necessityIndicator="optional" />,
    );
    await expect(
      optional.getByRole("textbox", { name: "Email (optional)" }),
    ).toBeVisible();
  });
});

/**
 * Whether the required star is drawn whole inside its label, in the
 * palette's error colour.
 */
async function starIsDrawn(root: MountResult): Promise<boolean> {
  return root.locator(".gridkit-forms-field-required").evaluate((star) => {
    const label = star.closest(".gridkit-forms-field-label");
    if (label === null) {
      return false;
    }
    const probe = document.createElement("span");
    probe.style.color = "var(--gridkit-error)";
    star.append(probe);
    const errorColor = getComputedStyle(probe).color;
    probe.remove();
    const box = star.getBoundingClientRect();
    const within = label.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.left >= within.left - 0.5 &&
      box.right <= within.right + 0.5 &&
      getComputedStyle(star).color === errorColor
    );
  });
}

test.describe("The required star", () => {
  const visible: readonly LabelPosition[] = ["top", "floating", "start"];
  for (const labelPosition of visible) {
    test(`shows after a ${labelPosition} label, for the field's required and for the input's own`, async ({
      mount,
    }) => {
      const byField = await mount(
        <FieldHarness labelPosition={labelPosition} required />,
      );
      await expect(byField.locator(".gridkit-forms-field-required")).toHaveText(
        "*",
      );
      expect(await starIsDrawn(byField)).toBe(true);
      await byField.unmount();

      const byInput = await mount(
        <FieldHarness labelPosition={labelPosition} inputRequired />,
      );
      await expect(email(byInput)).toHaveAttribute("aria-required", "true");
      await expect(email(byInput)).toHaveAccessibleName("Email");
      expect(await starIsDrawn(byInput)).toBe(true);
      await expect(field(byInput)).toHaveClass(/\bis-required\b/);
    });
  }

  test("stays on a floating label once it has risen", async ({ mount }) => {
    const root = await mount(
      <FieldHarness labelPosition="floating" required />,
    );
    await email(root).focus();
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
    expect(await starIsDrawn(root)).toBe(true);
  });

  test('goes with necessityIndicator="none", and aria-required stays', async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness required inputRequired necessityIndicator="none" />,
    );
    await expect(root.locator(".gridkit-forms-field-required")).toHaveCount(0);
    await expect(email(root)).toHaveAttribute("aria-required", "true");
  });
});

test.describe("A floating label", () => {
  test("rises on focus and comes back down when the field is left empty", async ({
    mount,
  }) => {
    const root = await mount(<FieldHarness labelPosition="floating" />);
    await expect(field(root)).not.toHaveClass(/\bis-label-raised\b/);
    expect(await labelScale(root)).toBe(1);

    await email(root).focus();
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
    await expect.poll(() => labelScale(root)).toBe(0.75);
    // Raised, it sits across the control's top edge.
    const label = await root
      .locator(".gridkit-forms-field-label")
      .boundingBox();
    const control = await email(root).boundingBox();
    expect(label).not.toBeNull();
    expect(control).not.toBeNull();
    if (label !== null && control !== null) {
      expect(Math.abs(label.y + label.height / 2 - control.y)).toBeLessThan(1);
    }

    await root.getByRole("textbox", { name: "Next" }).focus();
    await expect(field(root)).not.toHaveClass(/\bis-label-raised\b/);
    await expect.poll(() => labelScale(root)).toBe(1);
  });

  test("stays up while the field holds typed text", async ({ mount }) => {
    const root = await mount(<FieldHarness labelPosition="floating" />);
    await email(root).click();
    await email(root).pressSequentially("ada@example.com");
    await root.getByRole("textbox", { name: "Next" }).focus();
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);

    await email(root).fill("");
    await root.getByRole("textbox", { name: "Next" }).focus();
    await expect(field(root)).not.toHaveClass(/\bis-label-raised\b/);
  });

  test("rises for a value the app sets, and falls when the app empties it", async ({
    mount,
  }) => {
    const root = await mount(<FieldHarness labelPosition="floating" />);
    await root.getByRole("button", { name: "Set to Ada" }).click();
    await expect(email(root)).toHaveValue("Ada");
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);

    await root.getByRole("button", { name: "Empty it" }).click();
    await expect(email(root)).toHaveValue("");
    await expect(field(root)).not.toHaveClass(/\bis-label-raised\b/);
  });

  test("starts up for a default value", async ({ mount }) => {
    const root = await mount(
      <FieldHarness labelPosition="floating" defaultValue="ada@example.com" />,
    );
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
  });

  test("hides the placeholder until it has risen", async ({ mount }) => {
    const root = await mount(
      <FieldHarness labelPosition="floating" placeholder="name@example.com" />,
    );
    const placeholderOpacity = () =>
      email(root).evaluate(
        (input) => getComputedStyle(input, "::placeholder").opacity,
      );
    await expect.poll(placeholderOpacity).toBe("0");
    await email(root).focus();
    await expect.poll(placeholderOpacity).not.toBe("0");
  });

  test("moves by a transition of its transform, and without one under reduced motion", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FieldHarness labelPosition="floating" />);
    const transition = () =>
      root.locator(".gridkit-forms-field-label").evaluate((label) => {
        const style = getComputedStyle(label);
        return {
          properties: style.transitionProperty.split(/,\s*/),
          seconds: Math.max(
            ...style.transitionDuration
              .split(/,\s*/)
              .map((duration) => parseFloat(duration)),
          ),
        };
      });
    const moving = await transition();
    expect(moving.properties).toContain("transform");
    expect(moving.seconds).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(async () => (await transition()).seconds).toBe(0);
  });
});

test.describe("A floating label above the input", () => {
  const settled = (root: MountResult) => floatingLabelPlace(field(root));

  for (const { where, harness } of [
    {
      where: "on an ancestor",
      harness: () => (
        <div className="gridkit-forms-floating-above">
          <FieldHarness labelPosition="floating" />
        </div>
      ),
    },
    {
      where: "on the field",
      harness: () => (
        <FieldHarness
          labelPosition="floating"
          className="gridkit-forms-floating-above"
        />
      ),
    },
  ]) {
    test(`rises above the control, in line with its start, with the class ${where}`, async ({
      mount,
    }) => {
      const root = await mount(harness());
      const resting = await settled(root);
      // At rest it lies inside the control.
      expect(resting.labelBottom).toBeGreaterThan(resting.controlTop);

      await email(root).focus();
      await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
      const raised = await settled(root);
      expect(raised.labelBottom).toBeLessThanOrEqual(raised.controlTop);
      expect(Math.abs(raised.textStart - raised.controlStart)).toBeLessThan(1);
      // The same size as a label raised onto the border.
      expect(await labelScale(root)).toBe(0.75);
      expect(raised.fieldHeight).toBe(resting.fieldHeight);
    });
  }

  test("rises above the control's start in right-to-left text", async ({
    mount,
  }) => {
    const root = await mount(
      <div dir="rtl" className="gridkit-forms-floating-above">
        <FieldHarness labelPosition="floating" />
      </div>,
    );
    await email(root).focus();
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
    const raised = await settled(root);
    expect(raised.labelBottom).toBeLessThanOrEqual(raised.controlTop);
    expect(Math.abs(raised.textStart - raised.controlStart)).toBeLessThan(1);
  });

  test("lands on the border without the class", async ({ mount }) => {
    const root = await mount(<FieldHarness labelPosition="floating" />);
    await email(root).focus();
    await expect(field(root)).toHaveClass(/\bis-label-raised\b/);
    const raised = await settled(root);
    expect(raised.labelBottom).toBeGreaterThan(raised.controlTop);
  });
});

test.describe("Field messages", () => {
  test("announce an error through the input's description once it shows", async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness required description="Your work address" />,
    );
    const messages = root.locator(".gridkit-forms-field-messages");
    await expect(messages).toHaveAttribute("aria-live", "polite");
    await expect(email(root)).not.toHaveAttribute("aria-invalid");

    await email(root).click();
    await email(root).press("a");
    await email(root).press("Backspace");
    await email(root).press("Enter");
    await expect(email(root)).toHaveAccessibleDescription(
      "Your work address Error: Enter a value",
    );
    await expect(email(root)).toHaveAttribute("aria-invalid", "true");
    await expect(field(root)).toHaveClass(/\bis-error\b/);

    await email(root).pressSequentially("ada");
    await expect(email(root)).toHaveAccessibleDescription("Your work address");
    await expect(email(root)).not.toHaveAttribute("aria-invalid");
  });

  test("show the app's messages, most serious first, and only an error makes the input invalid", async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness
        message={[
          { text: "Saved", severity: "success" },
          { text: "A personal address", severity: "warning" },
          { text: "Checked against the directory", severity: "info" },
        ]}
      />,
    );
    await expect(root.locator(".gridkit-forms-message")).toHaveText([
      "Warning: A personal address",
      "Information: Checked against the directory",
      "Success: Saved",
    ]);
    await expect(field(root)).toHaveClass(/\bis-warning\b/);
    await expect(email(root)).not.toHaveAttribute("aria-invalid");
  });
});

test.describe("Field modes", () => {
  test("display mode shows the value as text in a group the label names", async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness
        label="Name"
        mode="display"
        defaultValue="Ada Lovelace"
        name="name"
      />,
    );
    await expect(root.getByRole("textbox", { name: "Name" })).toHaveCount(0);
    await expect(root.getByRole("group", { name: "Name" })).toHaveText(
      /Ada Lovelace/,
    );
    await expect(root.locator('input[type="hidden"]')).toHaveValue(
      "Ada Lovelace",
    );
  });

  test("display mode reads an empty value as no value", async ({ mount }) => {
    const root = await mount(<FieldHarness label="Name" mode="display" />);
    await expect(root.getByRole("group", { name: "Name" })).toHaveText(
      /No value/,
    );
  });

  test("a read-only field keeps its input focusable but unchangeable", async ({
    mount,
  }) => {
    const root = await mount(<FieldHarness readOnly defaultValue="ada" />);
    await expect(email(root)).toHaveAttribute("readonly", "");
    await expect(field(root)).toHaveClass(/\bis-readonly\b/);
    await email(root).focus();
    await expect(email(root)).toBeFocused();
    await email(root).press("x");
    await expect(email(root)).toHaveValue("ada");
  });

  test("a disabled field disables its input and shows only the app's messages", async ({
    mount,
  }) => {
    const root = await mount(
      <FieldHarness
        disabled
        required
        name="email"
        message={{ text: "Managed by your administrator", severity: "info" }}
      />,
    );
    await expect(email(root)).toBeDisabled();
    await expect(root.locator('input[type="hidden"]')).toBeDisabled();
    await expect(field(root)).toHaveClass(/\bis-disabled\b/);
    await expect(root.locator(".gridkit-forms-message")).toHaveText([
      "Information: Managed by your administrator",
    ]);
  });
});

test.describe("useField", () => {
  test("wires an app's own input into its field", async ({ mount }) => {
    const root = await mount(<OwnInputField />);
    const code = root.getByRole("textbox", { name: "Code" });
    await expect(code).toHaveAccessibleDescription("Six letters");
    await expect(code).toHaveAttribute("aria-required", "true");
    await expect(root).not.toHaveClass(/\bis-label-raised\b/);

    await code.fill("bad");
    await expect(root).toHaveClass(/\bis-label-raised\b/);
    await expect(code).toHaveAccessibleDescription(
      "Six letters Warning: That code is unusual",
    );
    await expect(root).toHaveClass(/\bis-warning\b/);

    await code.fill("");
    await code.blur();
    await expect(root).not.toHaveClass(/\bis-label-raised\b/);
  });
});

test.describe("Field help", () => {
  const HELP = "We only write to confirm a change to your account.";

  function helpButton(root: MountResult) {
    return root.getByRole("button", { name: "More information" });
  }

  test("is a button after the label, named apart from the input", async ({
    mount,
  }) => {
    for (const labelPosition of POSITIONS) {
      const root = await mount(
        <FieldHarness labelPosition={labelPosition} help={HELP} />,
      );
      await expect(email(root)).toHaveAccessibleName("Email");
      await expect(helpButton(root)).toHaveAccessibleDescription("Email");
      await expect(helpButton(root)).toHaveAttribute("aria-expanded", "false");
      await expect(
        root.locator(
          ".gridkit-forms-field-label-row > .gridkit-forms-field-help-button",
        ),
      ).toHaveCount(1);
      await root.unmount();
    }
  });

  test("opens from the keyboard, leaving focus on its button, and closes on Escape or Tab", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FieldHarness help={HELP} />);
    const button = helpButton(root);
    const panel = page.locator(".gridkit-forms-field-help");
    await button.focus();

    await page.keyboard.press("Enter");
    await expect(panel).toHaveText(HELP);
    await expect(panel).toHaveAttribute("role", "status");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(button).toHaveAttribute(
      "aria-controls",
      (await panel.getAttribute("id")) ?? "",
    );
    await expect(button).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();

    await page.keyboard.press("Space");
    await expect(panel).toHaveText(HELP);
    await page.keyboard.press("Tab");
    await expect(email(root)).toBeFocused();
    await expect(panel).toHaveCount(0);
  });

  test("opens and closes with presses on its button, and closes on a press outside", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FieldHarness help={HELP} />);
    const button = helpButton(root);
    const panel = page.locator(".gridkit-forms-field-help");

    await button.click();
    await expect(panel).toHaveText(HELP);
    await expect(button).toHaveClass(/\bis-open\b/);
    const buttonBox = await button.boundingBox();
    const panelBox = await panel.boundingBox();
    expect(panelBox?.y).toBeGreaterThan(
      (buttonBox?.y ?? 0) + (buttonBox?.height ?? 0),
    );

    await button.click();
    await expect(panel).toHaveCount(0);
    await expect(button).not.toHaveClass(/\bis-open\b/);

    await button.click();
    await expect(panel).toHaveText(HELP);
    await root.getByRole("textbox", { name: "Next" }).click();
    await expect(panel).toHaveCount(0);
  });

  test("opens in the field's direction", async ({ mount, page }) => {
    const root = await mount(
      <div dir="rtl">
        <FieldHarness help={HELP} />
      </div>,
    );
    await helpButton(root).click();
    await expect(page.locator(".gridkit-forms-field-help")).toHaveAttribute(
      "dir",
      "rtl",
    );
  });
});

test.describe("Message timing", () => {
  function name(root: MountResult) {
    return root.getByRole("textbox", { name: "Name" });
  }
  function shown(root: MountResult) {
    return root.locator(".gridkit-forms-message");
  }
  const TOO_SHORT = "Error: Enter at least 3 characters";

  test('"touched", the default, shows the messages once the field is left', async ({
    mount,
  }) => {
    const root = await mount(<MessageTimingHarness />);
    await name(root).click();
    await name(root).pressSequentially("ab");
    await expect(shown(root)).toHaveCount(0);
    await name(root).press("Tab");
    await expect(shown(root)).toHaveText([TOO_SHORT]);
  });

  test('"input" shows them from the first change', async ({ mount }) => {
    const root = await mount(<MessageTimingHarness showMessages="input" />);
    await expect(shown(root)).toHaveCount(0);
    await name(root).click();
    await name(root).press("a");
    await expect(shown(root)).toHaveText([TOO_SHORT]);
    await expect(name(root)).toHaveAttribute("aria-invalid", "true");
  });

  test('"submit" shows them only once a submit is tried', async ({ mount }) => {
    const root = await mount(<MessageTimingHarness showMessages="submit" />);
    await name(root).click();
    await name(root).pressSequentially("ab");
    await name(root).press("Tab");
    await expect(shown(root)).toHaveCount(0);
    await root.getByRole("button", { name: "Send" }).click();
    await expect(shown(root)).toHaveText([TOO_SHORT]);
    await expect(root.getByRole("status", { name: "Sent" })).toHaveText("0");
  });

  test('"always" shows them from the start', async ({ mount }) => {
    const root = await mount(<MessageTimingHarness showMessages="always" />);
    await expect(shown(root)).toHaveText(["Error: Enter a value"]);
    await expect(name(root)).toHaveAccessibleDescription(
      "Error: Enter a value",
    );
  });

  test("a field's own setting wins over its form's", async ({ mount }) => {
    const root = await mount(
      <MessageTimingHarness showMessages="submit" fieldShowMessages="always" />,
    );
    await expect(shown(root)).toHaveText(["Error: Enter a value"]);
  });

  test("the app's message shows whatever the setting", async ({ mount }) => {
    const root = await mount(
      <MessageTimingHarness showMessages="submit" message="From the app" />,
    );
    await expect(shown(root)).toHaveText(["Error: From the app"]);
  });
});

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { WarnOn } from "@gridkitjs/forms";
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import BoundWarningsHarness from "./support/formLibraries/BoundWarningsHarness";
import ReactHookFormWarningsHarness from "./support/formLibraries/ReactHookFormWarningsHarness";
import TanStackFormWarningsHarness from "./support/formLibraries/TanStackFormWarningsHarness";
import WarningsHarness from "./support/formLibraries/WarningsHarness";
import { typeInto } from "./support/forms/typeInto";

function status(root: MountResult, name: string) {
  return root.getByRole("status", { name, exact: true });
}

function button(root: MountResult, name: string) {
  return root.getByRole("button", { name, exact: true });
}

/** A message an input shows under it, by its text. */
function message(root: MountResult, text: string) {
  return root.locator(".gridkit-forms-message").filter({ hasText: text });
}

const OVER_LIMIT = "Over the credit limit";

test.describe("without a form library", () => {
  test("a warning shows on commit and goes when the value changes back", async ({
    mount,
  }) => {
    const root = await mount(<WarningsHarness />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await typeInto(amount, "150");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);

    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toBeVisible();
    await expect(message(root, OVER_LIMIT)).toHaveClass(/is-warning/);
    await expect(amount).not.toHaveAttribute("aria-invalid", "true");
    await expect(status(root, "Listed")).toHaveText(`amount: ${OVER_LIMIT}`);

    await amount.fill("");
    await typeInto(amount, "50");
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);
    await expect(status(root, "Listed")).toHaveText("");
  });

  test('with warnOn="change", a warning shows while typing', async ({
    mount,
  }) => {
    const root = await mount(<WarningsHarness warnOn="change" />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await typeInto(amount, "150");
    await expect(message(root, OVER_LIMIT)).toBeVisible();
    await expect(amount).toBeFocused();
  });

  test("a warning never blocks the submit, and check() at submit returns it, an async rule's too", async ({
    mount,
  }) => {
    const root = await mount(<WarningsHarness />);
    await typeInto(root.getByRole("spinbutton", { name: "Amount" }), "150");
    await typeInto(root.getByRole("textbox", { name: "Note" }), "urgent");

    await button(root, "Save").click();
    await expect(status(root, "Submitted")).toHaveText(
      '{"amount":150,"note":"urgent"}',
    );
    await expect(status(root, "Checked")).toHaveText(
      `amount: ${OVER_LIMIT}; note: Urgent notes go first`,
    );
    await expect(message(root, "Urgent notes go first")).toBeVisible();
  });

  test("check() catches a starting value over the limit that was never committed", async ({
    mount,
  }) => {
    const root = await mount(<WarningsHarness defaultAmount={250} />);
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);

    await button(root, "Save").click();
    await expect(status(root, "Submitted")).toHaveText(
      '{"amount":250,"note":null}',
    );
    await expect(status(root, "Checked")).toHaveText(`amount: ${OVER_LIMIT}`);
    await expect(message(root, OVER_LIMIT)).toBeVisible();
  });

  test("a reset clears the warnings, as does a value set from elsewhere", async ({
    mount,
  }) => {
    const root = await mount(<WarningsHarness defaultAmount={20} />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await amount.fill("");
    await typeInto(amount, "150");
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toBeVisible();

    await button(root, "Reset").click();
    await expect(amount).toHaveValue("20");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);

    await amount.fill("");
    await typeInto(amount, "200");
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toBeVisible();
    await button(root, "Push").click();
    await expect(amount).toHaveValue("500");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);
  });
});

test.describe("through useFieldBinding, with a fake form library", () => {
  test("a warning reads the library's values on commit, and goes when the value changes back", async ({
    mount,
  }) => {
    const root = await mount(<BoundWarningsHarness />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    const limit = root.getByRole("spinbutton", { name: "Limit" });
    await typeInto(amount, "150");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toBeVisible();
    await expect(message(root, OVER_LIMIT)).toHaveClass(/is-warning/);
    await expect(amount).not.toHaveAttribute("aria-invalid", "true");

    await limit.fill("");
    await typeInto(limit, "200");
    await amount.focus();
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);
    await expect(status(root, "Listed")).toHaveText("");
  });

  test('with warnOn="change", a warning shows while typing, also before the library has the value', async ({
    mount,
  }) => {
    const root = await mount(
      <BoundWarningsHarness warnOn="change" updateOn="commit" />,
    );
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await typeInto(amount, "150");
    await expect(message(root, OVER_LIMIT)).toBeVisible();
    await expect(amount).toBeFocused();
  });

  test("a warning never blocks the library's submit, and check() returns it, a starting value's too", async ({
    mount,
  }) => {
    const root = await mount(<BoundWarningsHarness defaultAmount={250} />);
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);

    await button(root, "Save").click();
    await expect(status(root, "Submitted")).toHaveText(
      '{"limit":100,"amount":250}',
    );
    await expect(status(root, "Checked")).toHaveText(`amount: ${OVER_LIMIT}`);
    await expect(message(root, OVER_LIMIT)).toBeVisible();
  });

  test("a library reset clears the warnings", async ({ mount }) => {
    const root = await mount(<BoundWarningsHarness />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await typeInto(amount, "150");
    await amount.press("Tab");
    await expect(message(root, OVER_LIMIT)).toBeVisible();

    await button(root, "Reset").click();
    await expect(amount).toHaveValue("");
    await expect(message(root, OVER_LIMIT)).toHaveCount(0);
    await expect(status(root, "Listed")).toHaveText("");
  });

  test("a field that leaves the page takes its warnings with it", async ({
    mount,
  }) => {
    const root = await mount(<BoundWarningsHarness />);
    const amount = root.getByRole("spinbutton", { name: "Amount" });
    await typeInto(amount, "150");
    await amount.press("Tab");
    await expect(status(root, "Listed")).toHaveText(`amount: ${OVER_LIMIT}`);

    await button(root, "Remove amount").click();
    await expect(amount).toHaveCount(0);
    await expect(status(root, "Listed")).toHaveText("");
  });
});

interface LibraryHarnessProps {
  readonly warnOn?: WarnOn;
  readonly defaultAmount?: number | null;
}

type Mount = (component: React.JSX.Element) => Promise<MountResult>;

// Each harness is named in its own JSX here: component tests mount only
// components imported and drawn in the spec file.
const LIBRARIES = [
  {
    library: "react-hook-form",
    mountHarness: (mount: Mount, props: LibraryHarnessProps = {}) =>
      mount(<ReactHookFormWarningsHarness {...props} />),
  },
  {
    library: "TanStack Form",
    mountHarness: (mount: Mount, props: LibraryHarnessProps = {}) =>
      mount(<TanStackFormWarningsHarness {...props} />),
  },
];

/** Presses Save, focused first so the field left shows its messages before the press lands. */
async function save(root: MountResult) {
  await button(root, "Save").focus();
  await button(root, "Save").click();
}

for (const { library, mountHarness } of LIBRARIES) {
  test.describe(`with ${library}`, () => {
    test("a warning reads the form's values on commit, and goes when the value changes back", async ({
      mount,
    }) => {
      const root = await mountHarness(mount);
      const amount = root.getByRole("spinbutton", { name: "Amount" });
      await typeInto(amount, "150");
      await expect(message(root, OVER_LIMIT)).toHaveCount(0);

      await amount.press("Tab");
      await expect(message(root, OVER_LIMIT)).toBeVisible();
      await expect(message(root, OVER_LIMIT)).toHaveClass(/is-warning/);
      await expect(amount).not.toHaveAttribute("aria-invalid", "true");
      await expect(status(root, "Listed")).toHaveText(`amount: ${OVER_LIMIT}`);

      const limit = root.getByRole("spinbutton", { name: "Limit" });
      await limit.fill("");
      await typeInto(limit, "200");
      await amount.focus();
      await amount.press("Tab");
      await expect(message(root, OVER_LIMIT)).toHaveCount(0);

      await amount.fill("");
      await typeInto(amount, "250");
      await amount.press("Tab");
      await expect(message(root, OVER_LIMIT)).toBeVisible();
      await amount.fill("");
      await typeInto(amount, "50");
      await amount.press("Tab");
      await expect(message(root, OVER_LIMIT)).toHaveCount(0);
      await expect(status(root, "Listed")).toHaveText("");
    });

    test('with warnOn="change", a warning shows while typing', async ({
      mount,
    }) => {
      const root = await mountHarness(mount, { warnOn: "change" });
      const amount = root.getByRole("spinbutton", { name: "Amount" });
      await typeInto(amount, "150");
      await expect(message(root, OVER_LIMIT)).toBeVisible();
      await expect(amount).toBeFocused();
    });

    test("a warning never blocks the submit, and check() in the submit handler returns it, a starting value's too", async ({
      mount,
    }) => {
      const root = await mountHarness(mount, { defaultAmount: 250 });
      await expect(message(root, OVER_LIMIT)).toHaveCount(0);

      await save(root);
      await expect(status(root, "Submitted")).toHaveText(
        '{"limit":100,"amount":250}',
      );
      await expect(status(root, "Checked")).toHaveText(`amount: ${OVER_LIMIT}`);
      await expect(message(root, OVER_LIMIT)).toBeVisible();
    });

    test("a reset clears the warnings", async ({ mount }) => {
      const root = await mountHarness(mount);
      const amount = root.getByRole("spinbutton", { name: "Amount" });
      await typeInto(amount, "150");
      await amount.press("Tab");
      await expect(message(root, OVER_LIMIT)).toBeVisible();

      await button(root, "Reset").click();
      await expect(amount).toHaveValue("");
      await expect(message(root, OVER_LIMIT)).toHaveCount(0);
      await expect(status(root, "Listed")).toHaveText("");
    });

    test("an error and a warning on one field both show, error first, and the summary lists both, its links focusing the field", async ({
      mount,
    }) => {
      const root = await mountHarness(mount);
      const amount = root.getByRole("spinbutton", { name: "Amount" });
      await typeInto(amount, "1500");
      await amount.press("Tab");
      await save(root);
      await expect(status(root, "Submitted")).toHaveText("");

      const shown = root
        .locator(".gridkit-forms-field")
        .filter({ hasText: "Amount" })
        .locator(".gridkit-forms-message");
      await expect(shown).toHaveText([
        "Error: At most 1000",
        `Warning: ${OVER_LIMIT}`,
      ]);
      await expect(shown.nth(0)).toHaveClass(/\bis-error\b/);
      await expect(shown.nth(1)).toHaveClass(/\bis-warning\b/);
      for (const index of [0, 1]) {
        await expect(
          shown.nth(index).locator(".gridkit-forms-message-icon svg"),
        ).toBeVisible();
      }
      await expect(amount).toHaveAttribute("aria-invalid", "true");

      const summary = root.locator(".gridkit-forms-message-summary");
      await expect(
        summary.locator(".gridkit-forms-message-summary-count"),
      ).toHaveText(["1 error", "1 warning"]);
      const items = summary.locator(".gridkit-forms-message-summary-item");
      await expect(items).toHaveText([
        "Amount: At most 1000",
        `Amount: ${OVER_LIMIT}`,
      ]);
      await expect(items.nth(1)).toHaveClass(/\bis-warning\b/);

      await root.getByRole("spinbutton", { name: "Limit" }).focus();
      await items.nth(1).getByRole("link").click();
      await expect(amount).toBeFocused();
    });
  });
}

// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";
import TypeIntoInputHarness from "./support/forms/TypeIntoInputHarness";

/** The text and caret of a control, the caret written as "|". */
function textWithCaret(control: Locator): Promise<string> {
  return control.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) {
      return "";
    }
    const caret = element.selectionStart ?? 0;
    return `${element.value.slice(0, caret)}|${element.value.slice(caret)}`;
  });
}

async function type(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Type" }).click();
}

function took(root: MountResult): Locator {
  return root.getByRole("status", { name: "Took" });
}

test.describe("typeIntoInput", () => {
  test("types over a text input's selection through its own pipeline", async ({
    mount,
  }) => {
    const root = await mount(
      <TypeIntoInputHarness input="text" text="Zed" selectFirst />,
    );

    await type(root);

    const field = root.getByRole("textbox", { name: "Field" });
    await expect(took(root)).toHaveText("true");
    await expect(field).toBeFocused();
    expect(await textWithCaret(field)).toBe("Zed|");
    await expect(eventItems(root)).toHaveText([
      "onBeforeInput typing",
      "onInput typing",
      "onChange typing",
    ]);
    expect((await loggedEvents(root)).at(-1)).toMatchObject({
      value: "Zed",
      previousValue: "Ada",
    });
  });

  test("focuses an input that has no focus before typing", async ({
    mount,
  }) => {
    const root = await mount(<TypeIntoInputHarness input="text" text="!" />);

    await type(root);

    const field = root.getByRole("textbox", { name: "Field" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(/^(?=.*!)(?=.*Ada).{4}$/);
  });

  test("a decimal separator typed into fixed decimals moves to them, as typed", async ({
    mount,
  }) => {
    const root = await mount(
      <TypeIntoInputHarness input="amount" text="," selectFirst />,
    );

    await type(root);

    expect(
      await textWithCaret(root.getByRole("spinbutton", { name: "Field" })),
    ).toBe("0,|00");
  });

  test("types into a date's first empty segment, focusing it", async ({
    mount,
  }) => {
    const root = await mount(<TypeIntoInputHarness input="date" text="4" />);

    await type(root);

    await expect(took(root)).toHaveText("true");
    await expect(
      root.locator("input[data-gridkit-forms-segment]").first(),
    ).toHaveValue("04");
    expect(
      (await loggedEvents(root))
        .filter((event) => event.name === "onChange")
        .at(-1),
    ).toMatchObject({ value: "2026-04-14", source: "typing" });
  });

  test("a checkbox takes no typing", async ({ mount }) => {
    const root = await mount(
      <TypeIntoInputHarness input="checkbox" text="x" />,
    );

    await type(root);

    await expect(took(root)).toHaveText("false");
    await expect(
      root.getByRole("checkbox", { name: "Field" }),
    ).not.toBeChecked();
    await expect(eventItems(root)).toHaveCount(0);
  });
});

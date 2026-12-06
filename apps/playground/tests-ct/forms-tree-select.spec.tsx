// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import { loggedEvents } from "./support/forms/loggedEvents";
import TreeSelectHarness from "./support/forms/TreeSelectHarness";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Department" });
}

function tree(page: Page): Locator {
  return page.getByRole("tree", { name: "Department" });
}

function item(page: Page, name: string): Locator {
  return tree(page).getByRole("treeitem", { name, exact: true });
}

/** The names of the nodes the tree shows, in order. */
async function shown(page: Page): Promise<string[]> {
  return tree(page)
    .locator(".gridkit-forms-tree-item:not(.is-pending)")
    .allTextContents();
}

/** The active row's text. */
async function activeName(root: MountResult, page: Page): Promise<string> {
  const id = await control(root).getAttribute("aria-activedescendant");
  return id === null
    ? ""
    : ((await page.locator(`[id="${id}"]`).textContent()) ?? "");
}

async function submitted(root: MountResult): Promise<string[]> {
  return root
    .locator('input[type="hidden"][name="department"]')
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

function chip(root: MountResult, name: string): Locator {
  return root
    .getByRole("list", { name: "Chosen" })
    .getByRole("listitem")
    .filter({ hasText: name });
}

async function commits(root: MountResult): Promise<unknown[]> {
  return (await loggedEvents(root))
    .filter((event) => event.name === "onCommit")
    .map((event) => event.value);
}

/** Opens the tree from the keyboard, with no node open. */
async function openTree(root: MountResult, page: Page): Promise<void> {
  await control(root).focus();
  await page.keyboard.press("ArrowDown");
  await expect(tree(page)).toBeVisible();
}

test.describe("TreeSelect", () => {
  test("opens a tree of its top-level nodes, with each node's level and place", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await expect(control(root)).toHaveAttribute("aria-haspopup", "tree");
    await openTree(root, page);

    expect(await shown(page)).toEqual(["Sales", "Operations", "Finance"]);
    await expect(item(page, "Operations")).toHaveAttribute("aria-level", "1");
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-posinset",
      "2",
    );
    await expect(item(page, "Operations")).toHaveAttribute("aria-setsize", "3");
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(item(page, "Finance")).not.toHaveAttribute(
      "aria-expanded",
      /.*/,
    );
    expect(await activeName(root, page)).toBe("Sales");
  });

  test("→ opens a node, then moves to its first child; ← moves to the parent, then closes it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await openTree(root, page);

    await page.keyboard.press("ArrowRight");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "true");
    expect(await activeName(root, page)).toBe("Sales");
    expect(await shown(page)).toEqual([
      "Sales",
      "EMEA sales",
      "Americas sales",
      "Operations",
      "Finance",
    ]);
    await page.keyboard.press("ArrowRight");
    expect(await activeName(root, page)).toBe("EMEA sales");
    await expect(item(page, "EMEA sales")).toHaveAttribute("aria-level", "2");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    expect(await activeName(root, page)).toBe("UK team");
    // A leaf goes nowhere.
    await page.keyboard.press("ArrowRight");
    expect(await activeName(root, page)).toBe("UK team");

    await page.keyboard.press("ArrowLeft");
    expect(await activeName(root, page)).toBe("EMEA sales");
    await page.keyboard.press("ArrowLeft");
    await expect(item(page, "EMEA sales")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await page.keyboard.press("ArrowLeft");
    expect(await activeName(root, page)).toBe("Sales");
    await page.keyboard.press("ArrowLeft");
    expect(await shown(page)).toEqual(["Sales", "Operations", "Finance"]);
  });

  test("↓ and ↑ walk the rows shown, Home and End reach the ends, and * opens every sibling", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await openTree(root, page);
    await page.keyboard.press("ArrowDown");
    expect(await activeName(root, page)).toBe("Operations");
    await page.keyboard.press("End");
    expect(await activeName(root, page)).toBe("Finance");
    await page.keyboard.press("Home");
    expect(await activeName(root, page)).toBe("Sales");

    await page.keyboard.press("*");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "true");
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("*");
    expect(await shown(page)).toContain("US team");
    expect(await shown(page)).toContain("UK team");
    expect(await shown(page)).not.toContain("Helpdesk");
  });

  test("the keys pass over a disabled node, unless disabled options take focus", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness defaultExpanded={["ops", "it"]} />,
    );
    await openTree(root, page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect(await activeName(root, page)).toBe("Infrastructure");
    await page.keyboard.press("ArrowDown");
    expect(await activeName(root, page)).toBe("Finance");
    await expect(item(page, "Legacy systems")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("with disabled options taking focus, the keys reach a disabled node, which Enter does not choose", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness
        defaultExpanded={["ops", "it"]}
        disabledOptions="focus"
      />,
    );
    await openTree(root, page);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowUp");
    expect(await activeName(root, page)).toBe("Legacy systems");
    await page.keyboard.press("Enter");
    await expect(tree(page)).toBeVisible();
    expect(await commits(root)).toEqual([]);
  });

  test("letters type ahead to the next node shown starting with them", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness defaultExpanded={["ops"]} />);
    await openTree(root, page);
    await page.keyboard.type("i");
    expect(await activeName(root, page)).toBe("IT");
  });

  test("PageDown and PageUp move the active node a page", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness many={1} defaultExpanded="all" />,
    );
    await openTree(root, page);
    await page.keyboard.press("PageDown");
    await expect.poll(() => activeName(root, page)).toMatch(/^Leaf 0\.0\.\d+$/);
    await page.keyboard.press("PageUp");
    await expect.poll(() => activeName(root, page)).toBe("Region 0");
  });

  test("Escape closes choosing nothing; Tab chooses the active node and moves on", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await openTree(root, page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(tree(page)).toHaveCount(0);
    expect(await submitted(root)).toEqual([""]);
    await expect(control(root)).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await page.keyboard.press("Tab");
    await expect(tree(page)).toHaveCount(0);
    expect(await submitted(root)).toEqual(["finance"]);
    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
  });

  test("Enter chooses the active node, closes and commits it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await openTree(root, page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");

    await expect(tree(page)).toHaveCount(0);
    await expect(control(root)).toHaveText("EMEA sales");
    expect(await submitted(root)).toEqual(["emea"]);
    expect(await commits(root)).toEqual(["emea"]);
    await expect(control(root)).toBeFocused();
  });

  test("with selectableParents off, Enter on a parent opens or closes it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness selectableParents={false} />);
    await openTree(root, page);
    await page.keyboard.press("Enter");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Enter");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(control(root)).toHaveText("Finance");
  });

  test("the chosen node shows, with its ancestors open, as the tree opens", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness defaultValue="br" />);
    await expect(control(root)).toHaveText("Brazil team");
    await openTree(root, page);
    await expect(item(page, "Brazil team")).toBeVisible();
    await expect(item(page, "Brazil team")).toHaveClass(/is-selected/);
    expect(await activeName(root, page)).toBe("Brazil team");
  });

  test("a press on the expander opens a node; a press on the row chooses it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness />);
    await control(root).click();
    await item(page, "Operations")
      .locator(".gridkit-forms-tree-item-toggle")
      .click();
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(tree(page)).toBeVisible();
    await item(page, "IT").click();
    await expect(tree(page)).toHaveCount(0);
    await expect(control(root)).toHaveText("IT");
  });

  test("in a right-to-left page, ← opens a node and → moves to its parent", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness dir="rtl" />);
    await openTree(root, page);
    await page.keyboard.press("ArrowLeft");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("ArrowLeft");
    expect(await activeName(root, page)).toBe("EMEA sales");
    await page.keyboard.press("ArrowRight");
    expect(await activeName(root, page)).toBe("Sales");
    await page.keyboard.press("ArrowRight");
    await expect(item(page, "Sales")).toHaveAttribute("aria-expanded", "false");
  });

  test("a search keeps the matches three levels down with their path open", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness searchable />);
    await control(root).click();
    await typeInto(control(root), "brazil");

    expect(await shown(page)).toEqual([
      "Sales",
      "Americas sales",
      "Brazil team",
    ]);
    await expect(item(page, "Brazil team").locator("mark")).toHaveText(
      "Brazil",
    );
    // Typing leaves no node active, so ← and → move the caret.
    await expect(control(root)).not.toHaveAttribute(
      "aria-activedescendant",
      /.+/,
    );
    await page.keyboard.press("ArrowLeft");
    await expect(item(page, "Americas sales")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(control(root)).toHaveValue("brazil");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect(await activeName(root, page)).toBe("Brazil team");
    await page.keyboard.press("Enter");
    await expect(control(root)).toHaveValue("Brazil team");
    expect(await submitted(root)).toEqual(["br"]);
  });

  test("a form's reset puts back the default value", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness defaultValue="finance" />);
    await openTree(root, page);
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    expect(await submitted(root)).toEqual(["sales"]);

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(control(root)).toHaveText("Finance");
    expect(await submitted(root)).toEqual(["finance"]);
  });
});

test.describe("TreeSelect, multiple", () => {
  test("Space ticks a node with its subtree, its parent shows mixed, and closing commits once", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness multiple defaultExpanded="all" />,
    );
    await expect(tree(page)).toHaveCount(0);
    await openTree(root, page);
    await expect(tree(page)).toHaveAttribute("aria-multiselectable", "true");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press(" ");

    await expect(item(page, "EMEA sales")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(item(page, "UK team")).toHaveAttribute("aria-checked", "true");
    await expect(item(page, "Sales")).toHaveAttribute("aria-checked", "mixed");
    expect(await submitted(root)).toEqual(["emea", "uk", "de"]);
    expect(await commits(root)).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(tree(page)).toHaveCount(0);
    expect(await commits(root)).toEqual([["emea", "uk", "de"]]);
    await expect(control(root)).toBeFocused();
  });

  for (const [mode, value] of [
    ["all", ["amer", "us", "br", "uk", "de", "emea", "sales"]],
    ["leaves", ["us", "br", "uk", "de"]],
    ["parent", ["sales"]],
  ] as const) {
    test(`valueMode "${mode}" holds what that mode keeps of a whole branch`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <TreeSelectHarness multiple valueMode={mode} defaultExpanded="all" />,
      );
      await control(root).click();
      await item(page, "Americas sales").click();
      await item(page, "UK team").click();
      await item(page, "Germany team").click();
      await expect(item(page, "Sales")).toHaveAttribute("aria-checked", "true");
      expect(await submitted(root)).toEqual(value);
    });
  }

  test("a disabled node locks its subtree", async ({ mount, page }) => {
    const root = await mount(
      <TreeSelectHarness multiple defaultExpanded="all" />,
    );
    await control(root).click();
    await item(page, "Operations").click();
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(item(page, "Mainframe")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(await submitted(root)).toEqual(["ops", "it", "helpdesk", "infra"]);
  });

  test("with tickThroughDisabled, ticks pass through a disabled node", async ({
    mount,
    page,
  }) => {
    const passing = await mount(
      <TreeSelectHarness multiple defaultExpanded="all" tickThroughDisabled />,
    );
    await control(passing).click();
    await item(page, "Operations").click();
    await expect(item(page, "Mainframe")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(item(page, "Legacy systems")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(await submitted(passing)).toEqual([
      "ops",
      "it",
      "helpdesk",
      "infra",
      "mainframe",
      "archive",
    ]);
  });

  test("without cascade a tick is the node's own", async ({ mount, page }) => {
    const root = await mount(
      <TreeSelectHarness multiple cascade={false} defaultExpanded="all" />,
    );
    await control(root).click();
    await item(page, "Sales").click();
    await expect(item(page, "UK team")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(await submitted(root)).toEqual(["sales"]);
  });

  test("removing a parent's chip unticks its subtree", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness multiple defaultValue={["emea", "uk", "de"]} />,
    );
    await expect(chip(root, "UK team")).toHaveCount(1);
    await root.getByRole("button", { name: "Remove EMEA sales" }).click();
    await expect(chip(root, "UK team")).toHaveCount(0);
    expect(await submitted(root)).toEqual([]);
    expect(await commits(root)).toEqual([null]);
    await expect(page.getByRole("tree")).toHaveCount(0);
  });

  test("a form's reset puts back the default value", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness multiple defaultValue={["finance"]} />,
    );
    await control(root).click();
    await item(page, "Sales").click();
    await page.keyboard.press("Escape");
    expect(await submitted(root)).toContain("sales");

    await root.getByRole("button", { name: "Reset" }).click();
    await expect(chip(root, "Sales")).toHaveCount(0);
    expect(await submitted(root)).toEqual(["finance"]);
  });
});

test.describe("TreeSelect, children on demand", () => {
  test("opening a node loads its children, with a loading row meanwhile", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness sourceDelay={300} />);
    await control(root).click();
    await expect(item(page, "Operations")).toBeVisible();
    await expect(item(page, "Operations")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");

    await expect(item(page, "Operations")).toHaveAttribute("aria-busy", "true");
    await expect(tree(page).locator(".is-pending")).toHaveText("Loading…");
    await expect(item(page, "IT")).toBeVisible();
    await expect(tree(page).locator(".is-pending")).toHaveCount(0);
    await expect(requests(root)).toContainText([
      'children "ops"',
      'answer children "ops"',
    ]);
    // Children loaded once stay loaded.
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await expect(item(page, "IT")).toBeVisible();
    await expect(
      requests(root).filter({ hasText: 'children "ops"' }),
    ).toHaveCount(2);
  });

  test("a failed load leaves a row that tries again", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness sourceDelay={100} />);
    await control(root).click();
    await expect(item(page, "Sales")).toBeVisible();
    await root.getByRole("button", { name: "Fail next request" }).click();
    await control(root).click();
    await item(page, "Sales")
      .locator(".gridkit-forms-tree-item-toggle")
      .click();
    const retry = tree(page).getByRole("treeitem", { name: "Try again" });
    await expect(retry).toBeVisible();

    await page.keyboard.press("ArrowDown");
    expect(await activeName(root, page)).toBe("Try again");
    await page.keyboard.press("Enter");
    await expect(item(page, "EMEA sales")).toBeVisible();
    await expect(retry).toHaveCount(0);
  });

  test("ticking a node whose children are not loaded loads them and ticks them all", async ({
    mount,
    page,
  }) => {
    const root = await mount(<TreeSelectHarness multiple sourceDelay={200} />);
    await control(root).click();
    await item(page, "Operations").click();
    await expect(requests(root)).toContainText(['answer children "ops"']);
    await expect.poll(() => submitted(root)).toEqual(["ops", "it"]);
  });

  test('in "parent" mode a tick asks for no children, and they arrive ticked', async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness multiple valueMode="parent" sourceDelay={200} />,
    );
    await control(root).click();
    await item(page, "Operations").click();
    expect(await submitted(root)).toEqual(["ops"]);
    await expect(requests(root).filter({ hasText: "children" })).toHaveCount(0);
    await item(page, "Operations")
      .locator(".gridkit-forms-tree-item-toggle")
      .click();
    await expect(item(page, "IT")).toHaveAttribute("aria-checked", "true");
    expect(await submitted(root)).toEqual(["ops"]);
  });
});

test.describe("TreeSelect, a long tree", () => {
  test("twenty thousand nodes open all at once and stay responsive", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <TreeSelectHarness many={20} defaultExpanded="all" />,
    );
    const started = Date.now();
    await openTree(root, page);
    await page.keyboard.press("End");
    // The row is drawn once the virtualizer has scrolled to it.
    await expect.poll(() => activeName(root, page)).toBe("Leaf 19.9.99");
    const took = Date.now() - started;
    test.info().annotations.push({
      type: "timing",
      description: `open and End over 20,220 nodes: ${String(took)}ms`,
    });
    expect(took).toBeLessThan(5000);
    expect(
      await tree(page).locator(".gridkit-forms-tree-item").count(),
    ).toBeLessThan(200);

    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => activeName(root, page)).toBe("Region 0");
    await expect(item(page, "Region 0")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});

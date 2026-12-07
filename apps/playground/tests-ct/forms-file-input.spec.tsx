// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import FileInputHarness from "./support/forms/FileInputHarness";
import { eventItems, loggedEvents } from "./support/forms/loggedEvents";

interface FileSpec {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

const SCAN: FileSpec = { name: "scan.png", type: "image/png", size: 1200 };
const NOTES: FileSpec = { name: "notes.txt", type: "text/plain", size: 300 };
const REPORT: FileSpec = {
  name: "report.pdf",
  type: "application/pdf",
  size: 2400,
};

function payload(file: FileSpec) {
  return {
    name: file.name,
    mimeType: file.type,
    buffer: Buffer.alloc(file.size, 1),
  };
}

/** The native file input, which a test fills as the file dialog would. */
function nativeInput(root: MountResult): Locator {
  return root.locator(".gridkit-forms-file-input-control");
}

async function chooseFiles(
  root: MountResult,
  ...files: FileSpec[]
): Promise<void> {
  await nativeInput(root).setInputFiles(files.map(payload));
}

/** A `DataTransfer` holding `files`, made in the page. */
async function transferOf(page: Page, files: readonly FileSpec[]) {
  return page.evaluateHandle((specs) => {
    const transfer = new DataTransfer();
    for (const spec of specs) {
      transfer.items.add(
        new File([new Uint8Array(spec.size).fill(1)], spec.name, {
          type: spec.type,
          lastModified: 1_700_000_000_000,
        }),
      );
    }
    return transfer;
  }, files);
}

/** Drops `files` on `target`, as a drag from the system's file manager ends. */
async function dropFiles(
  page: Page,
  target: Locator,
  ...files: FileSpec[]
): Promise<void> {
  const dataTransfer = await transferOf(page, files);
  await target.dispatchEvent("drop", { dataTransfer });
}

/** Empties the event log, for the action under test. */
async function clearEvents(root: MountResult): Promise<void> {
  await root.getByRole("button", { name: "Clear events" }).click();
  await expect(eventItems(root)).toHaveCount(0);
}

function zone(root: MountResult): Locator {
  return root.getByRole("button", { name: /^Attachments Choose/ });
}

function fileItems(root: MountResult): Locator {
  return root.locator(".gridkit-forms-file-item");
}

const commits = (how: string) => [
  `onBeforeChange ${how}`,
  `onChange ${how}`,
  `onValidate ${how}`,
  `onBeforeCommit ${how} ${how}`,
  `onCommit ${how} ${how}`,
];

test.describe("FileInput", () => {
  test("files chosen in the dialog join the value and commit at once", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    await chooseFiles(root, SCAN, NOTES);

    await expect(fileItems(root)).toHaveCount(2);
    await expect(fileItems(root).nth(0)).toContainText("scan.png");
    await expect(fileItems(root).nth(0)).toContainText("1.2 kB");
    await expect(eventItems(root)).toHaveText(commits("picker"));
    const change = (await loggedEvents(root))[1];
    expect(change?.value).toEqual(["scan.png", "notes.txt"]);
    expect(change?.added).toEqual(["scan.png", "notes.txt"]);
    expect(change?.removed).toEqual([]);
    expect(change?.native).toBe("change");
  });

  test("a file it already holds is skipped", async ({ mount, page }) => {
    const root = await mount(<FileInputHarness multiple />);
    await dropFiles(page, zone(root), SCAN);
    await clearEvents(root);
    await dropFiles(page, zone(root), REPORT, SCAN);

    await expect(fileItems(root)).toHaveCount(2);
    expect((await loggedEvents(root))[1]?.added).toEqual(["report.pdf"]);
  });

  test("with one file, a new one replaces it", async ({ mount }) => {
    const root = await mount(<FileInputHarness />);
    await expect(zone(root)).toHaveAccessibleName("Attachments Choose a file");
    await chooseFiles(root, SCAN);
    await clearEvents(root);
    await chooseFiles(root, NOTES);

    await expect(fileItems(root)).toHaveCount(1);
    await expect(fileItems(root)).toContainText("notes.txt");
    const change = (await loggedEvents(root))[1];
    expect(change?.added).toEqual(["notes.txt"]);
    expect(change?.removed).toEqual(["scan.png"]);
  });

  test("files dropped on it are added, with the drop as source", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    await dropFiles(page, zone(root), SCAN, REPORT);

    await expect(fileItems(root)).toHaveCount(2);
    await expect(eventItems(root)).toHaveText(commits("drop"));
    expect((await loggedEvents(root))[1]?.native).toBe("drop");
  });

  test("files dragged over it change its text, not only its colour", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    const input = root.locator(".gridkit-forms-file-input");
    const button = root.locator(".gridkit-forms-file-input-drop-zone");
    const dataTransfer = await transferOf(page, [SCAN]);

    await button.dispatchEvent("dragenter", { dataTransfer });
    await expect(button).toHaveAccessibleName("Attachments Drop to add");
    await expect(input).toHaveClass(/is-dragging/);
    await expect(root.locator(".gridkit-forms-file-input-button")).toHaveText(
      "Drop to add",
    );
    // Entering a child and leaving it keeps the drag.
    const icon = root.locator(".gridkit-forms-file-input-icon");
    await icon.dispatchEvent("dragenter", { dataTransfer });
    await icon.dispatchEvent("dragleave", { dataTransfer });
    await expect(input).toHaveClass(/is-dragging/);

    await button.dispatchEvent("dragleave", { dataTransfer });
    await expect(input).not.toHaveClass(/is-dragging/);
    await expect(root.locator(".gridkit-forms-file-input-button")).toHaveText(
      "Choose files",
    );
  });

  test("a larger drop target takes files dropped anywhere on it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple dropArea />);
    await dropFiles(page, root.getByTestId("drop-area"), NOTES);
    await expect(fileItems(root)).toHaveCount(1);
  });

  test("files pasted while focus is in it are added", async ({ mount }) => {
    const root = await mount(<FileInputHarness multiple />);
    await zone(root).focus();
    await zone(root).evaluate((button) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File(["hello"], "pasted.txt", { type: "text/plain" }),
      );
      const paste = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
      });
      // Firefox leaves out the `clipboardData` a constructed event is given.
      Object.defineProperty(paste, "clipboardData", { value: transfer });
      button.dispatchEvent(paste);
    });
    await expect(fileItems(root)).toHaveCount(1);
    await expect(eventItems(root).nth(1)).toHaveText("onBeforeChange paste");
  });

  test("a file too large is turned down with its reason, shown and announced at once", async ({
    mount,
  }) => {
    const root = await mount(
      <FileInputHarness multiple maxSize={2000} showMessages="submit" />,
    );
    await chooseFiles(root, SCAN, REPORT);

    await expect(fileItems(root)).toHaveCount(1);
    await expect(root.getByTestId("rejected")).toHaveText("report.pdf: size");
    await expect(
      root.locator(".gridkit-forms-field-messages, .gridkit-forms-message"),
    ).toContainText(["“report.pdf” is larger than 2 kB"]);
    await expect(root.locator('[role="status"][aria-live]')).toHaveText(
      "1 file added “report.pdf” is larger than 2 kB",
    );
    const change = (await loggedEvents(root))[1];
    expect(change?.rejected).toEqual(["report.pdf: size"]);

    // The next action clears the reason.
    await root.getByRole("button", { name: "Remove scan.png" }).click();
    await expect(root.locator(".gridkit-forms-message")).toHaveCount(0);
  });

  test("only accepted types and up to maxFiles join it", async ({ mount }) => {
    const root = await mount(
      <FileInputHarness multiple accept=".pdf, image/*" maxFiles={2} />,
    );
    await expect(zone(root)).toHaveAccessibleName(
      "Attachments Choose files PDF or image files",
    );
    await chooseFiles(root, SCAN, NOTES, REPORT);
    await expect(fileItems(root)).toHaveCount(2);
    await expect(root.getByTestId("rejected")).toHaveText("notes.txt: type");

    await chooseFiles(root, {
      ...NOTES,
      name: "more.pdf",
      type: "application/pdf",
    });
    await expect(root.getByTestId("rejected")).toHaveText("more.pdf: count");
    await expect(fileItems(root)).toHaveCount(2);
  });

  test("an empty file is turned down", async ({ mount }) => {
    const root = await mount(<FileInputHarness multiple />);
    await chooseFiles(root, { ...NOTES, size: 0 });
    await expect(fileItems(root)).toHaveCount(0);
    await expect(root.getByTestId("rejected")).toHaveText("notes.txt: empty");
  });

  test("a remove button takes its file out, commits, and hands focus on", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    await chooseFiles(root, SCAN, NOTES, REPORT);
    await zone(root).focus();
    await clearEvents(root);

    await root.getByRole("button", { name: "Remove notes.txt" }).click();
    await expect(fileItems(root)).toHaveCount(2);
    await expect(eventItems(root)).toHaveText(commits("remove"));
    const change = (await loggedEvents(root))[1];
    expect(change?.removed).toEqual(["notes.txt"]);
    await expect(
      root.getByRole("button", { name: "Remove report.pdf" }),
    ).toBeFocused();
    await expect(root.locator('[role="status"][aria-live]')).toHaveText(
      "notes.txt removed",
    );

    await root.getByRole("button", { name: "Remove report.pdf" }).click();
    await expect(
      root.getByRole("button", { name: "Remove scan.png" }),
    ).toBeFocused();
    await root.getByRole("button", { name: "Remove scan.png" }).click();
    await expect(zone(root)).toBeFocused();
    expect((await loggedEvents(root)).at(-1)?.value).toBeNull();
  });

  test("a plain form submits the files, dropped ones too, and the kept uploaded keys", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple existing />);
    await chooseFiles(root, SCAN);
    await dropFiles(page, zone(root), NOTES);
    await root.getByRole("button", { name: "Remove logo.png" }).click();
    await root.getByRole("button", { name: "Submit" }).click();

    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["attachments", "scan.png (1200)"],
        ["attachments", "notes.txt (300)"],
        ["keep", "doc-1"],
      ]),
    );
  });

  test("a required one refuses a plain form's submit until it holds a file", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness required />);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("");
    await expect(zone(root)).toBeFocused();
    await expect(
      root.locator(".gridkit-forms-file-input-control"),
    ).toHaveJSProperty("validationMessage", "Choose a file");

    await chooseFiles(root, SCAN);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([["attachments", "scan.png (1200)"]]),
    );
  });

  test("a form's reset puts back the default value and empties the native input", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple existing />);
    await chooseFiles(root, SCAN);
    await expect(fileItems(root)).toHaveCount(3);
    await root.getByRole("button", { name: "Reset" }).click();
    await expect(fileItems(root)).toHaveCount(2);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText(
      JSON.stringify([
        ["attachments", " (0)"],
        ["keep", "doc-1"],
        ["keep", "doc-2"],
      ]),
    );
  });

  test("the button is a tab stop that opens the file dialog", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    await root.getByRole("textbox", { name: "Before" }).focus();
    await page.keyboard.press("Tab");
    await expect(zone(root)).toBeFocused();
    expect((await loggedEvents(root))[0]?.name).toBe("onFocus");

    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Enter");
    await (await chooser).setFiles([payload(SCAN)]);
    await expect(fileItems(root)).toHaveCount(1);

    await page.keyboard.press("Tab");
    await expect(
      root.getByRole("button", { name: "Remove scan.png" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(root.getByRole("textbox", { name: "After" })).toBeFocused();
    expect((await loggedEvents(root)).at(-1)?.name).toBe("onBlur");
  });

  test("the app's status draws each upload's progress, its end and a retry", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple uploads />);
    await chooseFiles(root, SCAN);
    const item = fileItems(root).first();
    const progress = item.getByRole("progressbar", { name: "scan.png" });
    await expect(item).toHaveClass(/is-uploading/);
    await expect(progress).toHaveAttribute("aria-valuenow", "40");
    await expect(item).toContainText("Uploading 40%");

    await root.getByRole("button", { name: "Fail uploads" }).click();
    await expect(item).toHaveClass(/is-failed/);
    await expect(item).toContainText("The server refused it");
    await expect(progress).toHaveCount(0);
    await item.getByRole("button", { name: "Try again" }).click();
    await expect(root.getByTestId("retries")).toHaveText("1");

    await root.getByRole("button", { name: "Finish uploads" }).click();
    await expect(item).toHaveClass(/is-uploaded/);
    await expect(item).toContainText("Uploaded");
  });

  test("an uploaded file the app hands back links to it, with an icon by type", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple existing />);
    const contract = fileItems(root).first();
    await expect(contract).toHaveClass(/is-existing/);
    await expect(
      contract.getByRole("link", { name: "contract.pdf" }),
    ).toHaveAttribute("href", "#contract");
    await expect(contract).toContainText("245 kB");
    await expect(contract.locator(".gridkit-forms-file-icon svg")).toHaveCount(
      1,
    );
  });

  test("an image file is drawn as a picture, revoked as it is removed", async ({
    mount,
  }) => {
    const root = await mount(<FileInputHarness multiple />);
    await chooseFiles(root, SCAN, NOTES);
    const picture = fileItems(root)
      .first()
      .locator("img.gridkit-forms-file-preview");
    await expect(picture).toHaveAttribute("src", /^blob:/);
    await expect(
      fileItems(root).nth(1).locator(".gridkit-forms-file-icon"),
    ).toHaveCount(1);
    const url = await picture.getAttribute("src");

    await root.getByRole("button", { name: "Remove scan.png" }).click();
    const loads = await root.evaluate(async (_element, src) => {
      try {
        await fetch(src ?? "");
        return true;
      } catch {
        return false;
      }
    }, url);
    expect(loads).toBe(false);
  });

  test("read-only, it lists the files with no button and no remove", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple existing readOnly />);
    await expect(fileItems(root)).toHaveCount(2);
    await expect(
      root.locator(".gridkit-forms-file-input-drop-zone"),
    ).toHaveCount(0);
    await expect(root.locator(".gridkit-forms-file-remove")).toHaveCount(0);
    await dropFiles(page, root.locator(".gridkit-forms-file-input"), SCAN);
    await expect(fileItems(root)).toHaveCount(2);
  });

  test("disabled, nothing can be added or removed, and nothing is submitted", async ({
    mount,
    page,
  }) => {
    const root = await mount(<FileInputHarness multiple existing disabled />);
    await expect(zone(root)).toBeDisabled();
    await expect(
      root.getByRole("button", { name: "Remove logo.png" }),
    ).toBeDisabled();
    await dropFiles(page, root.locator(".gridkit-forms-file-input"), SCAN);
    await expect(fileItems(root)).toHaveCount(2);
    await root.getByRole("button", { name: "Submit" }).click();
    await expect(root.getByTestId("submitted")).toHaveText("[]");
  });

  test("display mode lists the names as text, an uploaded one as a link", async ({
    mount,
  }) => {
    const root = await mount(
      <FileInputHarness multiple existing mode="display" />,
    );
    const input = root.locator(".gridkit-forms-file-input");
    await expect(input).toHaveClass(/is-display/);
    await expect(
      input.getByRole("link", { name: "contract.pdf" }),
    ).toBeVisible();
    await expect(input.getByRole("listitem")).toHaveText([
      "contract.pdf",
      "logo.png",
    ]);
    await expect(root.getByRole("button", { name: /Choose/ })).toHaveCount(0);
  });
});

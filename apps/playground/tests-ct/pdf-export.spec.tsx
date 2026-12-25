import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { PdfExportGrid } from "../src/demos/PdfExportGrid";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import { readPdfPages } from "./support/readPdf";

async function chooseExportToPdf(root: MountResult, page: Page): Promise<void> {
  await root.locator('[data-gridkit-toolbar-item="export"]').click();
  await page
    .getByRole("menu", { name: "Export" })
    .getByRole("menuitem", { name: "Export to PDF" })
    .click();
}

/** Exports from the toolbar and reads the file that is downloaded. */
async function exportedPages(
  root: MountResult,
  page: Page,
): Promise<string[][]> {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    chooseExportToPdf(root, page),
  ]);
  expect(file.suggestedFilename()).toBe("pratki.pdf");
  return readPdfPages(await readFile(await file.path()));
}

test("exports groups, totals and text in the app's own font", async ({
  mount,
  page,
}) => {
  const root = await mountGrid(mount, <PdfExportGrid />, { width: 900 });

  const pages = await exportedPages(root, page);

  const [first = []] = pages;
  expect(first[0]).toBe("Пратки");
  expect(first).toContain("Купувач");
  expect(first).not.toContain("Месец 1");
  const texts = pages.flat();
  for (const text of [
    "Град: Скопје",
    "Град: Битола",
    "Град: Охрид",
    "Ѓорѓи Ќосев",
    "Đorđe Čović",
    "Łukasz Żółty",
    "Νίκος Γεωργίου",
  ]) {
    expect(texts).toContain(text);
  }
  const rowsWritten = texts.filter((text) => text === "Јана Петровска");
  expect(rowsWritten).toHaveLength(300);
  pages.forEach((page, index) => {
    expect(page).toContain("Купувач");
    expect(page).toContain(
      `Страница ${String(index + 1)} од ${String(pages.length)}`,
    );
  });
  await expect(root).toContainText("The PDF is ready.");
});

test("splits a wide table across pages, its first column on each", async ({
  mount,
  page,
}) => {
  const root = await mountGrid(mount, <PdfExportGrid />, { width: 900 });
  await root.getByLabel("Every column").check();

  const pages = await exportedPages(root, page);

  expect(pages[0]).not.toContain("Месец 12");
  expect(pages.flat()).toContain("Месец 12");
  for (const texts of pages) expect(texts).toContain("Купувач");
});

test("an export that is cancelled downloads nothing", async ({
  mount,
  page,
}) => {
  const downloads: string[] = [];
  page.on("download", (file) => downloads.push(file.suggestedFilename()));
  const root = await mountGrid(mount, <PdfExportGrid />, { width: 900 });
  // The export waits for its font, however fast the browser is.
  const held: (() => void)[] = [];
  await page.route("**/*.ttf", async (route) => {
    await new Promise<void>((release) => held.push(release));
    // The page may have given the request up by now.
    await route.continue().catch(() => undefined);
  });

  await chooseExportToPdf(root, page);
  await expect.poll(() => held.length).toBeGreaterThan(0);
  await root.getByRole("button", { name: "Cancel" }).click();

  await expect(root).toContainText("The export was cancelled.");
  for (const release of held) release();
  await page.unroute("**/*.ttf");
  // Only the export after it is saved.
  await exportedPages(root, page);
  expect(downloads).toEqual(["pratki.pdf"]);
});

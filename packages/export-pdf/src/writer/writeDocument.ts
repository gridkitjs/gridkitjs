import type { ExportTable } from "@gridkitjs/core";

import { createPdfDocument } from "../document/document";
import type { DocumentInformation } from "../document/information";
import { createWarnings } from "../errors";
import type { Work } from "../layout/work";
import { createSlicer, type Slicer, warn } from "../platform";
import { createTextIssues, type TextPolicy } from "../text/textIssues";
import { drawPages } from "./drawPages";
import type { FontLoader } from "./fontLoader";
import { layOutTable } from "./layOutTable";
import { createLook } from "./look";
import type { PageSetup } from "./pageOptions";
import { createTypefaces } from "./typefaces";

/** What a document is made with, beside its table. */
export interface DocumentInput {
  readonly page: PageSetup;
  /** Loads the app's fonts, or `undefined` to draw with the built-in ones. */
  readonly loader: FontLoader | undefined;
  /** Above the table on the first page, `""` for none. */
  readonly title: string;
  readonly information: DocumentInformation;
  readonly policy: Omit<TextPolicy, "hasSuppliedFont">;
}

/** Runs work to its end, letting the page draw in between. */
async function run<Result>(
  work: Work<Result>,
  slicer: Slicer,
): Promise<Result> {
  for (;;) {
    const step = work.next();
    if (step.done === true) return step.value;
    await slicer.pause();
  }
}

/** Writes a table as a PDF file, and gives its bytes. */
export async function writeDocument(
  table: ExportTable,
  { page: setup, loader, title, information, policy }: DocumentInput,
): Promise<Uint8Array> {
  const slicer = createSlicer();
  try {
    const page = setup.pageFor(table.columns.length);
    const document = createPdfDocument({ information, slicer });
    const warnings = createWarnings();
    const issues = createTextIssues(
      { ...policy, hasSuppliedFont: loader !== undefined },
      warnings,
    );
    const look = await createLook(
      createTypefaces({ loader, document, issues }),
    );

    const { fitToWidth } = setup;
    const laidOut = await run(
      layOutTable(table, { page, fitToWidth, title, look, issues }),
      slicer,
    );
    const { width, height } = page;
    for (const content of drawPages(laidOut, page, look)) {
      await document.addPage({ width, height, content });
      await slicer.pause();
    }
    const bytes = await document.finish();
    warnings.messages().forEach(warn);
    return bytes;
  } finally {
    slicer.close();
  }
}

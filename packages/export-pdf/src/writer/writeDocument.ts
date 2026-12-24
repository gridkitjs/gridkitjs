import type { ExportTable } from "@gridkitjs/core";

import { createPdfDocument } from "../document/document";
import type { DocumentInformation } from "../document/information";
import { createWarnings } from "../errors";
import { countRows } from "../layout/tableRows";
import type { Work } from "../layout/work";
import {
  createSlicer,
  createStopper,
  type Slicer,
  type StopSignal,
  warn,
} from "../platform";
import { createTextIssues, type TextPolicy } from "../text/textIssues";
import type { CellFunctions } from "./cells";
import type { ColumnSettings } from "./columnOptions";
import { drawPages } from "./drawPages";
import type { FontLoader } from "./fontLoader";
import { createImageLoader, createImageRegistry } from "./images";
import { layOutTable } from "./layOutTable";
import { createLook } from "./look";
import type { PageBandInput } from "./pageBands";
import type { PageSetup } from "./pageOptions";
import { createProgress, type ProgressInput } from "./progress";
import type { StyleSheet } from "./styles";
import type { Titles } from "./titles";
import { createTypefaces } from "./typefaces";

/** What a document is made with, beside its table. */
export interface DocumentInput {
  readonly page: PageSetup;
  /** Loads the app's fonts, or `undefined` to draw with the built-in ones. */
  readonly loader: FontLoader | undefined;
  readonly titles: Titles;
  readonly bands: PageBandInput;
  readonly columns: ColumnSettings;
  readonly styles: StyleSheet;
  readonly functions: CellFunctions;
  readonly information: DocumentInformation;
  /** Whether the file has the document's structure. */
  readonly isTagged: boolean;
  readonly policy: Omit<TextPolicy, "hasSuppliedFont">;
  /** What the app cancels the export with. */
  readonly signal: StopSignal | undefined;
  readonly onProgress: ProgressInput["onProgress"];
}

/** Each row is read, then given its height, then drawn. */
const STEPS_PER_ROW = 3;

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

/**
 * Writes a table as a PDF file, and gives its bytes. Nothing of it goes on
 * once it has ended, whether it is done, failed or was cancelled.
 */
export async function writeDocument(
  table: ExportTable,
  input: DocumentInput,
): Promise<Uint8Array> {
  const { page: setup, loader, functions, information } = input;
  const { columns: settings, styles: sheet } = input;
  const { signal, stop } = createStopper(input.signal);
  const slicer = createSlicer(signal);
  try {
    const page = setup.pageFor(table.columns.length);
    const document = createPdfDocument({
      information,
      slicer,
      isTagged: input.isTagged,
    });
    const warnings = createWarnings();
    const issues = createTextIssues(
      { ...input.policy, hasSuppliedFont: loader !== undefined },
      warnings,
    );
    const { columns } = table;
    const look = await createLook(
      {
        sheet,
        columns,
        settings,
        mayChange: functions.cellStyle !== undefined,
      },
      createTypefaces({ loader, document, issues, signal }),
    );

    const rowCount = countRows(table);
    const progress = createProgress({
      onProgress: input.onProgress,
      total: rowCount * STEPS_PER_ROW,
      signal,
    });
    const images = createImageRegistry();
    const { fitToWidth } = setup;
    const laidOut = await run(
      layOutTable(table, {
        page,
        fitToWidth,
        titles: input.titles,
        bands: input.bands,
        look,
        functions,
        settings,
        issues,
        warnings,
        images,
        progress,
      }),
      slicer,
    );
    const { width, height } = page;
    const rowsPerPage = rowCount / laidOut.pages.bands.length;
    const imageLoader = createImageLoader({
      images: images.images,
      order: laidOut.images,
      document,
      slicer,
      signal,
    });
    const drawing = { document, page, look, images: imageLoader };
    for await (const content of drawPages(laidOut, drawing)) {
      await document.addPage({ width, height, content });
      progress.advance(rowsPerPage);
      await slicer.pause();
    }
    const bytes = await document.finish();
    warnings.messages().forEach(warn);
    progress.finish();
    return bytes;
  } finally {
    stop();
    slicer.close();
  }
}

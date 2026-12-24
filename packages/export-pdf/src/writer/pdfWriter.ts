import type { ExportWriteContext, ExportWriter } from "@gridkitjs/core";

import { invalidOptionError } from "../errors";
import { createFontLoader, type FontLoader, type PdfFonts } from "./fontLoader";
import { type PdfPageOptions, readPageOptions } from "./pageOptions";
import { writeDocument } from "./writeDocument";

/** How `pdfWriter` writes a PDF. Every field is optional. */
export interface PdfWriterOptions {
  /** The paper, its margins, and how a wide table fits it. */
  readonly page?: PdfPageOptions | undefined;
  /**
   * The TrueType (`.ttf`) files to draw text with. Without them it is drawn
   * in Helvetica, which every PDF reader has and which covers Western
   * European Latin only. GridKit ships no font: for any other text, such as
   * Croatian, Polish, Cyrillic or Greek, the app has to supply one here, and
   * an export of such text without one is rejected.
   */
  readonly fonts?: PdfFonts | undefined;
  /**
   * A heading above the table on the first page, and the document's title. A
   * function is asked per export. None by default; the document's title is
   * then the export's `fileName`.
   */
  readonly title?:
    string | ((context: ExportWriteContext) => string) | undefined;
  /**
   * What to do about a character the font does not have, such as an emoji.
   * `"warn"`, the default, draws a box or a question mark in its place and
   * logs one warning; `"error"` rejects the export. Without `fonts`, a
   * letter, digit or currency sign that is missing always rejects it.
   */
  readonly missingGlyphs?: "warn" | "error" | undefined;
  /**
   * What to do about text in a script the writer cannot lay out, such as
   * Arabic, Hebrew, Hindi or Thai. `"error"`, the default, rejects the
   * export; `"replace"` draws boxes in its place and logs one warning.
   */
  readonly unsupportedText?: "error" | "replace" | undefined;
}

/** What a document without any other name is called. */
const DEFAULT_TITLE = "Export";

function createLoader(fonts: PdfFonts | undefined): FontLoader | undefined {
  if (fonts === undefined) return undefined;
  // Required by its type, which an app in plain JavaScript does not see.
  if ((fonts as Partial<PdfFonts>).regular === undefined) {
    throw invalidOptionError(
      "fonts has no regular font, which draws every text that has none of its own. " +
        'Supply a TrueType (.ttf) file, as in fonts: { regular: "/fonts/NotoSans-Regular.ttf" }.',
    );
  }
  return createFontLoader(fonts);
}

/** The title in a document's properties, which a reader shows as its name. */
function documentTitle(title: string, { options }: ExportWriteContext): string {
  if (title !== "") return title;
  const { fileName } = options;
  return typeof fileName === "string" && fileName !== ""
    ? fileName
    : DEFAULT_TITLE;
}

/** The grid's first language, else the runtime's. */
function languageOf({ locale }: ExportWriteContext): string {
  const first = typeof locale === "string" ? locale : locale?.[0];
  return first ?? new Intl.DateTimeFormat().resolvedOptions().locale;
}

/**
 * An `ExportWriter` for PDF: the table as the grid shows it, its columns
 * fitted to the page and their text wrapped, with the column names on every
 * page, group headers, summaries and the grand total in bold, and the number
 * of each page at its foot. Its text can be selected and searched. Register
 * it through the grid's `exportWriters`.
 *
 * An option that cannot be used throws a `PdfExportError` here, and what
 * goes wrong in an export rejects the promise `write` returns. Fonts are
 * loaded by the first export and kept for the writer's others, so make a
 * writer once, not on every render.
 */
export function pdfWriter(options: PdfWriterOptions = {}): ExportWriter {
  const {
    title = "",
    missingGlyphs = "warn",
    unsupportedText = "error",
  } = options;
  const page = readPageOptions(options.page);
  const loader = createLoader(options.fonts);

  return {
    format: "pdf",
    fileExtension: "pdf",
    mimeType: "application/pdf",
    write: async (table, context) => {
      const heading = typeof title === "function" ? title(context) : title;
      return writeDocument(table, {
        page,
        loader,
        title: heading,
        information: {
          title: documentTitle(heading, context),
          language: languageOf(context),
          creationDate: new Date(),
        },
        policy: { missingGlyphs, unsupportedText },
      });
    },
  };
}

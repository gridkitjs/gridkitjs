import type { ExportWriter } from "@gridkitjs/core";

import { invalidOptionError } from "../errors";
import type { PdfCellContent } from "./cellContent";
import type { CellFunctions, PdfCellContext } from "./cells";
import {
  checkColumnIds,
  type PdfColumnOptions,
  readColumns,
} from "./columnOptions";
import { createFontLoader, type FontLoader, type PdfFonts } from "./fontLoader";
import { checkMetadata, informationOf, type PdfMetadata } from "./metadata";
import { readChoice, readDate } from "./optionValues";
import { PAGE_NUMBER, type PageBandOption } from "./pageBands";
import { type PdfPageOptions, readPageOptions } from "./pageOptions";
import { type PdfCellStyle, type PdfStyles, readStyles } from "./styles";
import { type TextOption, titlesOf } from "./titles";
import { writeDocument } from "./writeDocument";

/**
 * How `pdfWriter` writes a PDF. Every field is optional. `Row` is the type of
 * the grid's rows, for the functions that are given one.
 */
export interface PdfWriterOptions<Row = unknown> {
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
   * function is asked per export. Defaults to the grid's `label`; `""` leaves
   * it out.
   */
  readonly title?: TextOption | undefined;
  /** A line under the title. A function is asked per export. */
  readonly subtitle?: TextOption | undefined;
  /**
   * When the document was made, in a line under those: `true` for its
   * `metadata.creationDate`, or a `Date` to print instead. Off by default.
   */
  readonly timestamp?: boolean | Date | undefined;
  /**
   * What is at the top of every page, above the title and the table: a text, a
   * text or an image for its `left`, `center` and `right`, or a function that
   * returns one of those for each page, or `undefined` for none. The function
   * can be called more than once for a page, so it has to return the same each
   * time.
   */
  readonly pageHeader?: PageBandOption | undefined;
  /**
   * The same at the foot of every page. The page's number at the right by
   * default, as in `"3 / 12"`; `false` for none.
   */
  readonly pageFooter?: PageBandOption | false | undefined;
  /**
   * How single columns are laid out and look, by column id, as in
   * `{ notes: { width: "fill", maxLines: 4 } }`. An id the grid has no column
   * for rejects the export; one of a hidden column does nothing.
   */
  readonly columns?: Readonly<Record<string, PdfColumnOptions>> | undefined;
  /** How the parts of the document look. */
  readonly styles?: PdfStyles | undefined;
  /**
   * Gives a cell a style of its own, such as a colour for a negative amount.
   * What it returns goes over the cell's other styles field by field, and
   * `undefined` leaves them as they are. Called once for each cell in order,
   * the column names excepted. It gets the app's own row too, with the fields
   * the grid does not show, and must not change it.
   */
  readonly cellStyle?:
    ((context: PdfCellContext<Row>) => PdfCellStyle | undefined) | undefined;
  /**
   * Puts a link or an image in the place of a cell's text, as in
   * `{ kind: "link", href: order.url }` and
   * `{ kind: "image", source: product.photo, height: 40, alt: product.name }`;
   * `undefined` leaves the text. Called as `cellStyle` is, right after it for
   * each cell. The header of a group can have no image.
   */
  readonly cellContent?:
    ((context: PdfCellContext<Row>) => PdfCellContent | undefined) | undefined;
  /** The document's properties: its author, its language and so on. */
  readonly metadata?: PdfMetadata | undefined;
  /**
   * Whether the file says what its text is: a heading, a column's name, a
   * cell of a row. Programs that read a document aloud need it, so it is on
   * unless `false`, which makes a file about a third as large, for tables of
   * tens of thousands of rows that nobody has read to them.
   */
  readonly tagged?: boolean | undefined;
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
export function pdfWriter<Row = unknown>(
  options: PdfWriterOptions<Row> = {},
): ExportWriter {
  const {
    timestamp,
    pageHeader: header,
    pageFooter = PAGE_NUMBER,
    metadata = {},
    tagged = true,
    missingGlyphs = "warn",
    unsupportedText = "error",
  } = options;
  if (typeof timestamp === "object") readDate(timestamp, "timestamp");
  checkMetadata(metadata);
  const footer = pageFooter === false ? undefined : pageFooter;
  readChoice(true, false)(tagged, "tagged");
  readChoice("warn", "error")(missingGlyphs, "missingGlyphs");
  readChoice("error", "replace")(unsupportedText, "unsupportedText");
  const functions: CellFunctions = {
    cellStyle: options.cellStyle,
    cellContent: options.cellContent,
  };
  const columns = readColumns(options.columns);
  const styles = readStyles(options.styles);
  const page = readPageOptions(options.page);
  const loader = createLoader(options.fonts);

  return {
    format: "pdf",
    fileExtension: "pdf",
    mimeType: "application/pdf",
    write: async (table, context) => {
      checkColumnIds(columns, context.columnIds);
      const date = metadata.creationDate ?? new Date();
      const titles = titlesOf(options, context, date);
      const { title } = titles;
      const {
        locale,
        options: { signal, onProgress },
      } = context;
      return writeDocument(table, {
        page,
        loader,
        titles,
        bands: { header, footer, context: { title, date, locale } },
        columns,
        styles,
        functions,
        isTagged: tagged,
        information: informationOf(metadata, title, context, date),
        policy: { missingGlyphs, unsupportedText },
        signal,
        onProgress,
      });
    },
  };
}

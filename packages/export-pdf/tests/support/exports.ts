import {
  defaultMessages,
  type ExportCell,
  type ExportTable,
  type ExportWriteContext,
} from "@gridkitjs/core";

import { pdfWriter, type PdfWriterOptions } from "../../src/index";
import { type PageRead, readPdf } from "./readPdf";

export const CONTEXT: ExportWriteContext = {
  locale: "en-GB",
  messages: defaultMessages,
  options: {},
};

export const cellsOf = (texts: readonly string[]): readonly ExportCell[] =>
  texts.map((text) => ({ value: text, text }));

type TableChoices = Partial<ExportTable> & { readonly columnCount?: number };

/** A table of text columns named `c0`, `c1` and so on. */
export function tableOf(
  rows: readonly (readonly string[])[],
  { columnCount = rows[0]?.length ?? 0, ...own }: TableChoices = {},
): ExportTable {
  return {
    columns: Array.from({ length: columnCount }, (_, index) => ({
      id: `c${String(index)}`,
      header: `c${String(index)}`,
      type: "string",
      alignment: "left",
      width: 100,
    })),
    header: true,
    rows: rows.map((texts, index) => ({
      kind: "data",
      rowId: `r${String(index)}`,
      cells: cellsOf(texts),
    })),
    footer: null,
    ...own,
  };
}

export async function write<Row>(
  table: ExportTable,
  options?: PdfWriterOptions<Row>,
  context = CONTEXT,
): Promise<Uint8Array> {
  const content = await pdfWriter(options).write(table, context);
  if (typeof content === "string") throw new Error("Expected bytes.");
  return content;
}

export const read = async <Row>(
  table: ExportTable,
  options?: PdfWriterOptions<Row>,
  context = CONTEXT,
) => readPdf(await write(table, options, context));

/** What the pages show, without the spaces a reader puts between two cells. */
export const textsOf = (pages: readonly PageRead[]) =>
  pages
    .flatMap(({ texts }) => texts.map(({ text }) => text))
    .filter((text) => text.trim() !== "");

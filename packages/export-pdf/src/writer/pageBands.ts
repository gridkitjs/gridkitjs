import type { FormatLocale } from "@gridkitjs/core";

import { placeBand } from "../layout/bands";
import type { PageBands } from "../layout/pages";
import type { DrawnTextStyle, Look } from "./look";

/**
 * A line at the top or the foot of a page: a text at its left, or a text in
 * each of its parts. Texts share the width and wrap in their part of it.
 */
export type PdfBand =
  | string
  | {
      readonly left?: string | undefined;
      readonly center?: string | undefined;
      readonly right?: string | undefined;
    };

/** The page a `pageHeader` or `pageFooter` is asked for. */
export interface PdfPageContext {
  /** From 1. */
  readonly page: number;
  readonly pageCount: number;
  /** The title as it is on the first page, `""` for none. */
  readonly title: string;
  /** When the document was made, its `metadata.creationDate`. */
  readonly date: Date;
  /** The grid's `locale`. */
  readonly locale: FormatLocale;
}

/** A band for every page, or a function that gives each page its own. */
export type PageBandOption =
  PdfBand | ((context: PdfPageContext) => PdfBand | undefined);

/** What the pages of a document have above and below the table. */
export interface PageBandInput {
  readonly header: PageBandOption | undefined;
  readonly footer: PageBandOption | undefined;
  readonly context: Omit<PdfPageContext, "page" | "pageCount">;
}

export const PAGE_NUMBER: PageBandOption = ({ page, pageCount }) => ({
  right: `${String(page)} / ${String(pageCount)}`,
});

function placeOption(
  option: PageBandOption | undefined,
  context: PdfPageContext,
  style: DrawnTextStyle,
  { part, width }: { readonly part: string; readonly width: number },
) {
  const band = typeof option === "function" ? option(context) : option;
  if (band === undefined) return undefined;
  const { left, center, right } =
    typeof band === "string" ? { left: band } : band;
  const prepare = (text = "") =>
    style.typeface.measurer.prepare(text, { part });
  return placeBand(
    { left: prepare(left), center: prepare(center), right: prepare(right) },
    style,
    width,
  );
}

/** The bands of a page by its number, for `layoutPages`. */
export function createBands(
  { header, footer, context }: PageBandInput,
  { pageHeader, pageFooter }: Look,
  width: number,
): (page: number, pageCount: number) => PageBands {
  return (page, pageCount) => {
    const own = { ...context, page, pageCount };
    return {
      header: placeOption(header, own, pageHeader, {
        part: "page header",
        width,
      }),
      footer: placeOption(footer, own, pageFooter, {
        part: "page footer",
        width,
      }),
    };
  };
}

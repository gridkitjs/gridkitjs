import type { FormatLocale } from "@gridkitjs/core";

import { placeBand } from "../layout/bands";
import type { PageBands } from "../layout/pages";
import type { ImageRegistry, PdfImage } from "./images";
import type { DrawnTextStyle, Look } from "./look";

/**
 * What is at the top or the foot of a page: a text at its left, or a text or
 * an image in each of its parts. They share the width, and texts wrap in their
 * part of it.
 */
export type PdfBand =
  | string
  | {
      readonly left?: string | PdfImage | undefined;
      readonly center?: string | PdfImage | undefined;
      readonly right?: string | PdfImage | undefined;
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

/** What the bands of a document are laid out with. */
export interface BandSetting {
  readonly look: Look;
  /** Of the page within its margins. */
  readonly width: number;
  readonly images: ImageRegistry;
}

export const PAGE_NUMBER: PageBandOption = ({ page, pageCount }) => ({
  right: `${String(page)} / ${String(pageCount)}`,
});

function placeOption(
  option: PageBandOption | undefined,
  context: PdfPageContext,
  style: DrawnTextStyle,
  part: string,
  { width, images }: BandSetting,
) {
  const band = typeof option === "function" ? option(context) : option;
  if (band === undefined) return undefined;
  const { left, center, right } =
    typeof band === "string" ? { left: band } : band;
  const prepare = (slot: string | PdfImage = "") =>
    typeof slot === "string"
      ? style.typeface.measurer.prepare(slot, { part })
      : images.add(slot, { part });
  return placeBand(
    { left: prepare(left), center: prepare(center), right: prepare(right) },
    style,
    width,
  );
}

/** The bands of a page by its number, for `layoutPages`. */
export function createBands(
  { header, footer, context }: PageBandInput,
  setting: BandSetting,
): (page: number, pageCount: number) => PageBands {
  const { pageHeader, pageFooter } = setting.look;
  return (page, pageCount) => {
    const own = { ...context, page, pageCount };
    return {
      header: placeOption(header, own, pageHeader, "page header", setting),
      footer: placeOption(footer, own, pageFooter, "page footer", setting),
    };
  };
}

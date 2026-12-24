import { type CellPlace, describePlace, type Warnings } from "../errors";
import type { TableCell } from "../layout/tableRows";
import { parseAddress } from "../platform";
import type { DrawnCellStyle, Look } from "./look";
import { readChoice } from "./optionValues";

/**
 * A link in the place of a cell's text. It is underlined, and blue unless its
 * cell was given a color.
 */
export interface PdfLink {
  readonly kind: "link";
  /**
   * A whole address, `http:`, `https:`, `mailto:` or `tel:`. A relative one,
   * or one that starts in any other way, prints as text that leads nowhere,
   * and the export logs one warning about them all.
   */
  readonly href: string;
  /** What it reads: the cell's own text unless given. */
  readonly text?: string | undefined;
}

/** What `cellContent` can put in the place of a cell's text. */
export type PdfCellContent = PdfLink;

/** Turns what `cellContent` returned for a cell into the cell it makes. */
export type ContentReader = (
  content: PdfCellContent,
  cell: TableCell<DrawnCellStyle>,
  place: CellPlace,
) => TableCell<DrawnCellStyle>;

const LINK_PROTOCOLS: ReadonlySet<string> = new Set([
  "http:",
  "https:",
  "mailto:",
  "tel:",
]);

/**
 * An address that is safe to follow, written as a URL is: a table's data may
 * come from anyone, and must not get a script into the file.
 */
function safeAddress(href: string): string | undefined {
  const address = parseAddress(href);
  return address !== undefined && LINK_PROTOCOLS.has(address.protocol)
    ? address.href
    : undefined;
}

const readKind = readChoice("link");

export function createContentReader(
  look: Look,
  warnings: Warnings,
): ContentReader {
  return ({ kind, href, text }, cell, place) => {
    readKind(kind, `the kind cellContent returned for ${describePlace(place)}`);
    const { style } = cell;
    const shown = text ?? cell.text;
    const link = safeAddress(href);
    if (link === undefined) {
      // An address the data lacks may be missing whatever its type says.
      const address = (href as string | null | undefined) ?? "";
      warnings.add("unsafe-link", address, place);
      return { text: shown, style };
    }
    return { text: shown, style: look.link(style), link };
  };
}

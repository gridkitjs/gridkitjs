import type { PageLink } from "./content";
import type { PdfFile } from "./file";
import {
  byteString,
  type ObjectId,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
} from "./objects";

/** The flag of an annotation that is printed (ISO 32000-1 table 165). */
const PRINTED = 4;

/**
 * Adds a link annotation (ISO 32000-1 section 12.5.6.5). One on several lines
 * has a quadrilateral for each, its corners in the order that readers expect,
 * which is not the standard's: the top two, then the bottom two.
 */
export function writeLink(
  file: PdfFile,
  { address, areas }: PageLink,
): ObjectId {
  const id = file.allocate();
  const edges = areas.map(({ x, y, width, height }) => ({
    left: x,
    bottom: y,
    right: x + width,
    top: y + height,
  }));
  const corners = edges.flatMap(({ left, bottom, right, top }) => [
    ...[left, top, right, top],
    ...[left, bottom, right, bottom],
  ]);
  file.add(
    id,
    pdfDictionary({
      Type: pdfName("Annot"),
      Subtype: pdfName("Link"),
      Rect: pdfNumbers([
        Math.min(...edges.map(({ left }) => left)),
        Math.min(...edges.map(({ bottom }) => bottom)),
        Math.max(...edges.map(({ right }) => right)),
        Math.max(...edges.map(({ top }) => top)),
      ]),
      QuadPoints: areas.length > 1 ? pdfNumbers(corners) : undefined,
      Border: pdfNumbers([0, 0, 0]),
      F: pdfNumber(PRINTED),
      A: pdfDictionary({
        S: pdfName("URI"),
        URI: byteString(address),
      }),
    }),
  );
  return id;
}

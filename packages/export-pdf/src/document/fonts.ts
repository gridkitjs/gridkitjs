import type { PdfFile } from "./file";
import {
  type ObjectId,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
} from "./objects";

/**
 * A font every PDF reader has, so that a file names it and holds no glyphs.
 * Text in one is written in `WinAnsiEncoding`. Lengths are in thousandths of
 * the font's size.
 */
export interface BuiltInFontData {
  readonly name:
    | "Helvetica"
    | "Helvetica-Bold"
    | "Helvetica-Oblique"
    | "Helvetica-BoldOblique";
  /** The code the first of `widths` belongs to; the rest follow it. */
  readonly firstCode: number;
  readonly widths: readonly number[];
  readonly ascent: number;
  /** Negative, as it is below the baseline. */
  readonly descent: number;
  readonly capHeight: number;
  /** In degrees, negative for a font that leans to the right. */
  readonly italicAngle: number;
  /** How thick the vertical strokes are. */
  readonly stemWidth: number;
  /** Left, bottom, right and top of all the glyphs, laid over each other. */
  readonly boundingBox: readonly [number, number, number, number];
}

/** Bits of a font descriptor's `Flags`, ISO 32000-1 table 123. */
const NONSYMBOLIC = 1 << 5;
const ITALIC = 1 << 6;

/** Writes the objects of a built-in font, and gives the font's own. */
export function writeBuiltInFont(
  file: PdfFile,
  font: BuiltInFontData,
): ObjectId {
  const id = file.allocate();
  const descriptor = file.allocate();
  const name = pdfName(font.name);
  // PDF lets the widths and the descriptor of these fonts be left out, but
  // PDFium then spaces some characters, the euro sign among them, by the font
  // it draws in Helvetica's place.
  file.add(
    id,
    pdfDictionary({
      Type: pdfName("Font"),
      Subtype: pdfName("Type1"),
      BaseFont: name,
      Encoding: pdfName("WinAnsiEncoding"),
      FirstChar: pdfNumber(font.firstCode),
      LastChar: pdfNumber(font.firstCode + font.widths.length - 1),
      Widths: pdfNumbers(font.widths),
      FontDescriptor: pdfReference(descriptor),
    }),
  );
  file.add(
    descriptor,
    pdfDictionary({
      Type: pdfName("FontDescriptor"),
      FontName: name,
      Flags: pdfNumber(NONSYMBOLIC | (font.italicAngle === 0 ? 0 : ITALIC)),
      FontBBox: pdfNumbers(font.boundingBox),
      ItalicAngle: pdfNumber(font.italicAngle),
      Ascent: pdfNumber(font.ascent),
      Descent: pdfNumber(font.descent),
      CapHeight: pdfNumber(font.capHeight),
      StemV: pdfNumber(font.stemWidth),
    }),
  );
  return id;
}

import { encodeUtf8 } from "../platform";
import type { PdfFile } from "./file";
import {
  byteString,
  type ObjectId,
  pdfArray,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
} from "./objects";
import { toUnicodeMap } from "./toUnicode";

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
const SYMBOLIC = 1 << 2;
const NONSYMBOLIC = 1 << 5;
const ITALIC = 1 << 6;

/**
 * A TrueType file does not say how thick its stems are. A descriptor has to,
 * but readers only use it to find a substitute for a font that is missing.
 */
const NOMINAL_STEM_WIDTH = 80;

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

/**
 * A TrueType font to put in the file, cut down to the characters used. Text
 * in one is written in two-byte codes. Lengths are in thousandths of the
 * font's size.
 */
export interface EmbeddedFontData {
  readonly name: string;
  readonly ascent: number;
  /** Negative, as it is below the baseline. */
  readonly descent: number;
  readonly capHeight: number;
  /** In degrees, negative for a font that leans to the right. */
  readonly italicAngle: number;
  /** Left, bottom, right and top of all the glyphs, laid over each other. */
  readonly boundingBox: readonly [number, number, number, number];
  /** What each code stands for: the first one's is 1, the rest follow it. */
  readonly characters: readonly string[];
  /** How wide each of `characters` is. */
  readonly widths: readonly number[];
  /** The font file, in which a code's glyph has the code as its number. */
  readonly file: Uint8Array;
}

/**
 * The six letters that tell one subset of a font from another (ISO 32000-1
 * section 9.6.4), worked out from its characters so that the same text gives
 * the same file.
 */
function subsetTag(characters: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const byte of encodeUtf8(characters.join(""))) {
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  }
  let tag = "";
  for (let letter = 0; letter < 6; letter += 1) {
    tag += String.fromCharCode(0x41 + (hash % 26));
    hash = Math.floor(hash / 26);
  }
  return tag;
}

/**
 * Writes an embedded font as the object `id`: a composite font whose codes
 * are its glyphs' numbers (ISO 32000-1 section 9.7).
 */
export async function writeEmbeddedFont(
  file: PdfFile,
  id: ObjectId,
  font: EmbeddedFontData,
): Promise<void> {
  const descendant = file.allocate();
  const descriptor = file.allocate();
  const fontFile = file.allocate();
  const toUnicode = file.allocate();
  const name = pdfName(`${subsetTag(font.characters)}+${font.name}`);

  file.add(
    id,
    pdfDictionary({
      Type: pdfName("Font"),
      Subtype: pdfName("Type0"),
      BaseFont: name,
      Encoding: pdfName("Identity-H"),
      DescendantFonts: pdfArray([pdfReference(descendant)]),
      ToUnicode: pdfReference(toUnicode),
    }),
  );
  file.add(
    descendant,
    pdfDictionary({
      Type: pdfName("Font"),
      Subtype: pdfName("CIDFontType2"),
      BaseFont: name,
      CIDSystemInfo: pdfDictionary({
        Registry: byteString("Adobe"),
        Ordering: byteString("Identity"),
        Supplement: pdfNumber(0),
      }),
      FontDescriptor: pdfReference(descriptor),
      DW: pdfNumber(0),
      W: pdfArray([pdfNumber(1), pdfNumbers(font.widths)]),
      CIDToGIDMap: pdfName("Identity"),
    }),
  );
  file.add(
    descriptor,
    pdfDictionary({
      Type: pdfName("FontDescriptor"),
      FontName: name,
      Flags: pdfNumber(SYMBOLIC),
      FontBBox: pdfNumbers(font.boundingBox),
      ItalicAngle: pdfNumber(font.italicAngle),
      Ascent: pdfNumber(font.ascent),
      Descent: pdfNumber(font.descent),
      CapHeight: pdfNumber(font.capHeight),
      StemV: pdfNumber(NOMINAL_STEM_WIDTH),
      FontFile2: pdfReference(fontFile),
    }),
  );
  await file.addStream(fontFile, font.file, {
    entries: { Length1: pdfNumber(font.file.length) },
  });
  await file.addStream(toUnicode, encodeUtf8(toUnicodeMap(font.characters)));
}

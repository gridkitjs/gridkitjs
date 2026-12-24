import type { PageFont } from "../document/content";
import type { PdfDocument } from "../document/document";
import { byteString, codeString, type PdfValue } from "../document/objects";
import { type BuiltInFont, HELVETICA } from "../font/builtInFonts";
import type { TrueTypeFont } from "../font/trueTypeFont";
import type { StopSignal } from "../platform";
import { createBuiltInFace } from "../text/builtInFace";
import type { DrawnCharacter } from "../text/drawnCharacter";
import { createFontFace } from "../text/fontFace";
import type { TextIssues } from "../text/textIssues";
import { createTextMeasurer, type TextMeasurer } from "../text/textMeasurer";
import type { FontLoader, FontStyle } from "./fontLoader";

/** A font as one document measures its text and draws it. */
interface DocumentFont {
  readonly measurer: TextMeasurer;
  /** How far it reaches above the baseline, for a size of 1. */
  readonly ascent: number;
  /** The same below it, negative. */
  readonly descent: number;
  /** A line the measurer gave, as the document's pages write it. */
  readonly encode: (line: string) => PdfValue;
  /** The font on a page. The file holds it only once this is called. */
  readonly pageFont: () => PageFont;
}

/** What draws a style: a font, and what it has to be made to look like. */
export interface Typeface extends DocumentFont {
  readonly imitate: FontStyle;
}

export interface TypefaceSources {
  /** Loads the app's fonts, or `undefined` to draw with the built-in ones. */
  readonly loader: FontLoader | undefined;
  readonly document: PdfDocument;
  readonly issues: TextIssues;
  /** Stops the export, and so its wait for a font. */
  readonly signal: StopSignal;
}

/** The font's lengths are in thousandths of its size. */
const UNITS_PER_EM = 1000;

const NOTHING: FontStyle = { bold: false, italic: false };

function builtInFontFor({ bold, italic }: FontStyle): BuiltInFont {
  if (bold) return italic ? HELVETICA.boldItalic : HELVETICA.bold;
  return italic ? HELVETICA.italic : HELVETICA.regular;
}

/**
 * Gives the typeface for each style of one document. Styles drawn with the
 * same font share it, so that the file holds it once.
 */
export function createTypefaces({
  loader,
  document,
  issues,
  signal,
}: TypefaceSources): (style: FontStyle) => Promise<Typeface> {
  const fonts = new Map<BuiltInFont | TrueTypeFont, DocumentFont>();

  const share = (
    font: BuiltInFont | TrueTypeFont,
    draw: (character: string) => DrawnCharacter,
    encode: DocumentFont["encode"],
    addFont: () => PageFont,
  ): DocumentFont => {
    let pageFont: PageFont | undefined;
    const shared: DocumentFont = {
      measurer: createTextMeasurer(draw, issues),
      ascent: font.metrics.ascent / UNITS_PER_EM,
      descent: font.metrics.descent / UNITS_PER_EM,
      encode,
      pageFont: () => (pageFont ??= addFont()),
    };
    fonts.set(font, shared);
    return shared;
  };

  const shareBuiltIn = (font: BuiltInFont) => {
    const { draw, encode } = createBuiltInFace(font);
    return share(
      font,
      draw,
      (line) => byteString(encode(line)),
      () => document.addBuiltInFont(font.metrics),
    );
  };

  const shareSupplied = (font: TrueTypeFont) => {
    const { draw, encode, used } = createFontFace(font);
    return share(
      font,
      draw,
      (line) => codeString(encode(line)),
      () => document.addEmbeddedFont(used),
    );
  };

  return async (style) => {
    if (loader === undefined) {
      const font = builtInFontFor(style);
      return { ...(fonts.get(font) ?? shareBuiltIn(font)), imitate: NOTHING };
    }
    const { font, imitate } = await loader.load(style, signal);
    return { ...(fonts.get(font) ?? shareSupplied(font)), imitate };
  };
}

import { fontError } from "../errors";
import { MISSING_GLYPH } from "../font/characterMap";
import { MAX_GLYPHS } from "../font/subset";
import type { TrueTypeFont, TrueTypeMetrics } from "../font/trueTypeFont";
import type { DrawnCharacter } from "./drawnCharacter";
import { drawnAs } from "./fallbacks";

/** The font's lengths are in thousandths of its size. */
const UNITS_PER_EM = 1000;

/** What a document embeds of a font: the characters its text used. */
export interface UsedFont extends TrueTypeMetrics {
  /** By their codes, of which the first is 1. */
  readonly characters: readonly string[];
  /** How wide each of `characters` is, in thousandths of the font's size. */
  readonly widths: readonly number[];
  /** A font file with the glyph of each code under the code as its number. */
  readonly file: Uint8Array;
}

/** A supplied font as the text of one document uses it. */
export interface FontFace {
  /**
   * `text` in the codes the document draws it with, each as two bytes. A
   * character the font lacks has a code too: it draws the font's missing
   * glyph, and still copies out as itself.
   */
  readonly encode: (text: string) => readonly number[];
  readonly draw: (character: string) => DrawnCharacter;
  /** The font as used by all the text encoded so far. */
  readonly used: () => UsedFont;
}

/**
 * Gives each character the next code when it is first used, so that text can
 * be written before it is known which characters the font file will hold. Each
 * character has its own code, not each glyph: a font may draw two characters
 * with one glyph, and text has to copy out as the character it was.
 */
export function createFontFace(font: TrueTypeFont): FontFace {
  const codes = new Map<string, number>();
  const glyphs: number[] = [];

  const ownGlyph = (character: string) =>
    font.glyphOf(character.codePointAt(0) ?? 0);

  const glyphFor = (character: string) => {
    const drawn = drawnAs(
      character,
      (candidate) => ownGlyph(candidate) !== MISSING_GLYPH,
    );
    return drawn === undefined ? MISSING_GLYPH : ownGlyph(drawn);
  };

  const codeOf = (character: string) => {
    const known = codes.get(character);
    if (known !== undefined) return known;
    glyphs.push(glyphFor(character));
    const code = glyphs.length;
    if (code >= MAX_GLYPHS) {
      throw fontError(
        "font-unsupported",
        font.origin,
        `cannot be used for more than ${String(MAX_GLYPHS - 1)} different characters in one file.`,
      );
    }
    codes.set(character, code);
    return code;
  };

  return {
    encode: (text) => {
      const bytes: number[] = [];
      for (const character of text) {
        const code = codeOf(character);
        bytes.push(code >> 8, code & 0xff);
      }
      return bytes;
    },
    draw: (character) => {
      const glyph = glyphFor(character);
      return {
        width: font.advanceOf(glyph) / UNITS_PER_EM,
        isMissing: glyph === MISSING_GLYPH,
      };
    },
    used: () => ({
      ...font.metrics,
      characters: [...codes.keys()],
      widths: glyphs.map(font.advanceOf),
      file: font.subset(glyphs),
    }),
  };
}

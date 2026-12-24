import type { BuiltInFont } from "../font/builtInFonts";
import type { DrawnCharacter } from "./drawnCharacter";
import { drawnAs } from "./fallbacks";

/** Drawn for a character the font lacks: it has no glyph for that. */
const MISSING = "?";

/** A built-in font as the text of a document uses it. */
export interface BuiltInFace {
  /** `text` in the font's encoding, one character per byte. */
  readonly encode: (text: string) => string;
  readonly draw: (character: string) => DrawnCharacter;
}

export function createBuiltInFace(font: BuiltInFont): BuiltInFace {
  /** The bytes of the characters met so far. */
  const known = new Map<string, string>();

  const has = (character: string) => font.encode(character).bytes !== "";

  const byteOf = (character: string) => {
    let byte = known.get(character);
    if (byte === undefined) {
      byte = font.encode(drawnAs(character, has) ?? MISSING).bytes;
      known.set(character, byte);
    }
    return byte;
  };

  return {
    encode: (text) => {
      let bytes = "";
      for (const character of text) bytes += byteOf(character);
      return bytes;
    },
    draw: (character) => ({
      width: font.measure(byteOf(character)),
      isMissing: drawnAs(character, has) === undefined,
    }),
  };
}

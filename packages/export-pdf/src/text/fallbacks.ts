import { REPLACEMENT_CHARACTER, SOFT_HYPHEN } from "./cleanText";

const SPACE = /\p{Space_Separator}/u;

/**
 * What to draw for a character a font lacks, the best first. `Intl` puts two
 * of them in numbers: the minus sign U+2212 and the narrow space U+202F.
 */
const FALLBACKS: Readonly<Record<string, readonly string[]>> = {
  "\u2212": ["\u2013", "-"],
  "\u2010": ["-"],
  "\u2011": ["-"],
  [SOFT_HYPHEN]: ["-"],
};

/**
 * The character whose glyph a font draws for `character`: itself, or one that
 * looks like it. `undefined` when the font has neither, and always for the
 * replacement character, so that text which cannot be drawn looks the same
 * whatever the font.
 */
export function drawnAs(
  character: string,
  has: (character: string) => boolean,
): string | undefined {
  if (character === REPLACEMENT_CHARACTER) return undefined;
  if (has(character)) return character;
  if (SPACE.test(character)) return has(" ") ? " " : undefined;
  return FALLBACKS[character]?.find(has);
}

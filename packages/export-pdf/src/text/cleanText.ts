/** Where a line may break, drawn as nothing. */
export const ZERO_WIDTH_SPACE = "\u200b";
/** Where a word may break, drawn as a hyphen at the end of a line and as nothing elsewhere. */
export const SOFT_HYPHEN = "\u00ad";
/** Stands for text that cannot be drawn as what it is. */
export const REPLACEMENT_CHARACTER = "\ufffd";

/** The characters Unicode's line breaking (UAX #14) always ends a line at. */
const LINE_ENDS = /\r\n|[\r\v\f\u0085\u2028\u2029]/g;

/**
 * What draws nothing: control characters, the marks around annotations, and
 * what Unicode has a program ignore if it does not support it, such as
 * direction marks, joiners and variation selectors.
 */
const INVISIBLE =
  /(?![\n\u00ad\u200b])[\p{Cc}\p{Default_Ignorable_Code_Point}\ufff9-\ufffb]/gu;

const NONCHARACTERS = /\p{Noncharacter_Code_Point}/gu;

/**
 * `text` as it is to be drawn: composed (NFC), since a font draws an accented
 * letter better than a letter and an accent, with `\n` as its only line end
 * and with nothing invisible but the two characters that say where a line may
 * break.
 */
export function cleanText(text: string): string {
  return text
    .normalize("NFC")
    .replace(LINE_ENDS, "\n")
    .replaceAll("\t", " ")
    .replace(INVISIBLE, "")
    .toWellFormed()
    .replace(NONCHARACTERS, REPLACEMENT_CHARACTER);
}

/** Marks, and the Korean vowels and finals that join the letter before them. */
const COMBINING = /[\p{M}\u1161-\u1175\u11a8-\u11c2]/u;

/**
 * Whether a character of one code unit is left as it is by `cleanText` wherever it stands, so
 * that a text of nothing but such characters needs no cleaning.
 */
export function isAlwaysClean(character: string): boolean {
  return !COMBINING.test(character) && cleanText(character) === character;
}

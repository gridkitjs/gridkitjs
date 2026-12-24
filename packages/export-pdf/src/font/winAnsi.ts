/**
 * The characters of `WinAnsiEncoding` (ISO 32000-1 annex D.2) that do not
 * have their Unicode code there, by theirs in the encoding. Every other
 * printable character of ASCII and Latin-1 keeps its own code.
 */
const WINDOWS_CHARACTERS: Readonly<Record<string, number>> = {
  "€": 0x80,
  "‚": 0x82,
  ƒ: 0x83,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  ˆ: 0x88,
  "‰": 0x89,
  Š: 0x8a,
  "‹": 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  š: 0x9a,
  "›": 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
};

/**
 * A character's code in `WinAnsiEncoding`, or `undefined` when it has none:
 * the built-in fonts cannot draw it.
 */
export function winAnsiCode(character: string): number | undefined {
  const codePoint = character.codePointAt(0);
  if (codePoint === undefined) return undefined;
  const keepsItsCode =
    (codePoint >= 0x20 && codePoint <= 0x7e) ||
    (codePoint >= 0xa0 && codePoint <= 0xff);
  return keepsItsCode ? codePoint : WINDOWS_CHARACTERS[character];
}

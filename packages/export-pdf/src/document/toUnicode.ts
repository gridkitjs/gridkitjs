import { hexString, type PdfValue, utf16String } from "./objects";

/** The most entries ISO 32000-1 section 9.10.3 allows in one block. */
const ENTRIES_PER_BLOCK = 100;

/** A two-byte character code, as text in an embedded font is written in. */
function codeString(code: number): PdfValue {
  return hexString([code >> 8, code & 0xff]);
}

/**
 * The map a reader searches and copies text with (ISO 32000-1 section
 * 9.10.3), in the form of the specification's own example: the first of
 * `characters` has the code 1, and the rest follow it.
 */
export function toUnicodeMap(characters: readonly string[]): string {
  const entries = characters.map(
    (character, index) => `${codeString(index + 1)} ${utf16String(character)}`,
  );
  const blocks: string[] = [];
  for (let start = 0; start < entries.length; start += ENTRIES_PER_BLOCK) {
    const block = entries.slice(start, start + ENTRIES_PER_BLOCK);
    blocks.push(`${String(block.length)} beginbfchar`, ...block, "endbfchar");
  }
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
    ...blocks,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n");
}

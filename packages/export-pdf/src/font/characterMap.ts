import { fontError, type FontOrigin } from "../errors";
import type { FontTable } from "./fontTable";

/** The glyph drawn for a character a font lacks. */
export const MISSING_GLYPH = 0;

/** The glyph a font has for a Unicode code point, or `MISSING_GLYPH`. */
export type CharacterMap = (codePoint: number) => number;

const UNICODE_PLATFORM = 0;
const WINDOWS_PLATFORM = 3;

/** The Windows platform's encodings: Unicode's first plane, and all of it. */
const WINDOWS_BMP = 1;
const WINDOWS_FULL = 10;

const RECORD_BYTES = 8;

/** The bytes before a format 12 subtable's groups, and in each of them. */
const GROUPS_START = 16;
const GROUP_BYTES = 12;

/** The bytes before a format 4 subtable's arrays. */
const ARRAYS_START = 14;

/**
 * The first of `count` ranges, sorted by where they end, that ends at
 * `codePoint` or after it. `count` when none does.
 */
function firstRangeEndingAt(
  codePoint: number,
  count: number,
  endOf: (range: number) => number,
): number {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (endOf(middle) < codePoint) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Format 12: ranges of code points, each with the glyph of its first. */
function segmentedCoverage(subtable: FontTable): CharacterMap {
  const count = subtable.uint32(12);
  const groups = subtable.from(GROUPS_START);
  groups.slice(0, count * GROUP_BYTES);

  return (codePoint) => {
    const range = firstRangeEndingAt(codePoint, count, (index) =>
      groups.uint32(index * GROUP_BYTES + 4),
    );
    if (range === count) return MISSING_GLYPH;
    const group = range * GROUP_BYTES;
    const first = groups.uint32(group);
    return codePoint < first
      ? MISSING_GLYPH
      : groups.uint32(group + 8) + codePoint - first;
  };
}

/**
 * Format 4: ranges of the first plane, in four parallel arrays. A range's
 * glyphs follow its code points at a distance, or are listed in an array that
 * its range offset points to, counted from the offset itself.
 */
function segmentMapping(subtable: FontTable): CharacterMap {
  const arrayBytes = subtable.uint16(6);
  const count = Math.floor(arrayBytes / 2);
  const ends = subtable.from(ARRAYS_START);
  // Two unused bytes follow the first array.
  const starts = ends.from(arrayBytes + 2);
  const deltas = starts.from(arrayBytes);
  const rangeOffsets = deltas.from(arrayBytes);
  rangeOffsets.slice(0, arrayBytes);

  return (codePoint) => {
    // The last range is a filler for U+FFFF, which is not a character.
    if (codePoint >= 0xffff) return MISSING_GLYPH;
    const range = firstRangeEndingAt(codePoint, count, (index) =>
      ends.uint16(index * 2),
    );
    if (range === count) return MISSING_GLYPH;
    const entry = range * 2;
    const first = starts.uint16(entry);
    if (codePoint < first) return MISSING_GLYPH;
    const rangeOffset = rangeOffsets.uint16(entry);
    const delta = deltas.uint16(entry);
    if (rangeOffset === 0) return (codePoint + delta) & 0xffff;
    const listed = rangeOffsets.uint16(
      entry + rangeOffset + (codePoint - first) * 2,
    );
    return listed === MISSING_GLYPH ? MISSING_GLYPH : (listed + delta) & 0xffff;
  };
}

/** Reads the `cmap` table's Unicode subtable. */
export function readCharacterMap(
  cmap: FontTable,
  glyphCount: number,
  origin: FontOrigin,
): CharacterMap {
  /** The Unicode subtables, by their format. */
  const subtables = new Map<number, FontTable>();
  const count = cmap.uint16(2);
  for (let index = 0; index < count; index += 1) {
    const record = 4 + index * RECORD_BYTES;
    const platform = cmap.uint16(record);
    const encoding = cmap.uint16(record + 2);
    const isUnicode =
      platform === UNICODE_PLATFORM ||
      (platform === WINDOWS_PLATFORM &&
        (encoding === WINDOWS_BMP || encoding === WINDOWS_FULL));
    if (!isUnicode) continue;
    const subtable = cmap.from(cmap.uint32(record + 4));
    subtables.set(subtable.uint16(0), subtable);
  }

  const full = subtables.get(12);
  const firstPlane = subtables.get(4);
  let find: CharacterMap;
  if (full !== undefined) find = segmentedCoverage(full);
  else if (firstPlane !== undefined) find = segmentMapping(firstPlane);
  else {
    throw fontError(
      "font-unsupported",
      origin,
      "does not say which Unicode characters its glyphs are for, as symbol fonts do not. Supply a font for text.",
    );
  }

  return (codePoint) => {
    const glyph = find(codePoint);
    if (glyph >= glyphCount) {
      throw cmap.damaged(
        `gives a character glyph ${String(glyph)}, of ${String(glyphCount)}`,
      );
    }
    return glyph;
  };
}

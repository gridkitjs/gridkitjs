import type { FontOrigin } from "../errors";
import { createFontTable, type FontTable } from "./fontTable";

/** Another glyph a composite one is made of. */
export interface GlyphPart {
  readonly glyph: number;
  /** Where in the composite's outline the part's number is. */
  readonly offset: number;
}

/** The outlines of a font, from its `glyf` and `loca` tables. */
export interface Glyphs {
  /** A glyph as the file holds it. Empty for one that draws nothing. */
  readonly outline: (glyph: number) => Uint8Array;
  /** What a glyph is made of: nothing, unless it is a composite. */
  readonly parts: (glyph: number) => readonly GlyphPart[];
}

/** The number of contours and the bounding box, before every outline. */
const OUTLINE_HEADER_BYTES = 10;

/** Bits of a part's flags, which say how much follows its glyph's number. */
const WORD_ARGUMENTS = 0x0001;
const ONE_SCALE = 0x0008;
const MORE_PARTS = 0x0020;
const TWO_SCALES = 0x0040;
const FOUR_SCALES = 0x0080;

/** The bytes of a part's record that has `flags`. */
function partLength(flags: number): number {
  const placement = (flags & WORD_ARGUMENTS) === 0 ? 2 : 4;
  let scale = 0;
  if ((flags & ONE_SCALE) !== 0) scale = 2;
  else if ((flags & TWO_SCALES) !== 0) scale = 4;
  else if ((flags & FOUR_SCALES) !== 0) scale = 8;
  return 4 + placement + scale;
}

/**
 * Where each outline starts, and where the last one ends. The outlines are in
 * the order of their glyphs, so together they are no longer than `glyf`.
 */
function readOffsets(
  loca: FontTable,
  glyphCount: number,
  isLong: boolean,
  glyfLength: number,
): Uint32Array {
  loca.slice(0, (glyphCount + 1) * (isLong ? 4 : 2));
  const offsets = new Uint32Array(glyphCount + 1);
  let previous = 0;
  for (let glyph = 0; glyph <= glyphCount; glyph += 1) {
    const offset = isLong ? loca.uint32(glyph * 4) : loca.uint16(glyph * 2) * 2;
    if (offset < previous || offset > glyfLength) {
      throw loca.damaged(
        `places glyph ${String(glyph)} at byte ${String(offset)}, out of order or past the outlines' end`,
      );
    }
    offsets[glyph] = offset;
    previous = offset;
  }
  return offsets;
}

export function readGlyphs({
  glyf,
  loca,
  hasLongOffsets,
  glyphCount,
  origin,
}: {
  readonly glyf: FontTable;
  readonly loca: FontTable;
  readonly hasLongOffsets: boolean;
  readonly glyphCount: number;
  readonly origin: FontOrigin;
}): Glyphs {
  const offsets = readOffsets(loca, glyphCount, hasLongOffsets, glyf.length);

  const outline = (glyph: number) => {
    const start = offsets[glyph] ?? 0;
    return glyf.slice(start, (offsets[glyph + 1] ?? start) - start);
  };

  return {
    outline,
    parts: (glyph) => {
      const bytes = outline(glyph);
      if (bytes.length === 0) return [];
      const table = createFontTable(`glyph ${String(glyph)}`, bytes, origin);
      const isComposite = table.int16(0) < 0;
      if (!isComposite) return [];

      const parts: GlyphPart[] = [];
      let start = OUTLINE_HEADER_BYTES;
      let flags: number;
      do {
        flags = table.uint16(start);
        const part = table.uint16(start + 2);
        if (part >= glyphCount) {
          throw table.damaged(
            `is made of glyph ${String(part)}, of ${String(glyphCount)}`,
          );
        }
        parts.push({ glyph: part, offset: start + 2 });
        start += partLength(flags);
      } while ((flags & MORE_PARTS) !== 0);
      return parts;
    },
  };
}

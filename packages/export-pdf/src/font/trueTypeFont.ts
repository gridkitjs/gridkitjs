import { fontError, type FontOrigin } from "../errors";
import { type CharacterMap, readCharacterMap } from "./characterMap";
import { buildFontFile, openFontFile } from "./fontFile";
import type { FontTable } from "./fontTable";
import { readGlyphs } from "./glyphs";
import { type HorizontalMetric, subsetGlyphs } from "./subset";

/** Lengths are in thousandths of the font's size. */
const UNITS_PER_EM = 1000;

/** The size of each table whose length is fixed. */
const HEAD_BYTES = 54;
const HHEA_BYTES = 36;
const MAXP_BYTES = 32;

/** The number every `head` table has, to tell it from anything else. */
const HEAD_MAGIC = 0x5f0f3cf5;

/** The range the specification allows for a font's units to its size. */
const MIN_UNITS = 16;
const MAX_UNITS = 16384;

/** How high capitals are, by the ascent, in a font that does not say. */
const CAP_HEIGHT_RATIO = 0.7;

/** The `name` table's number for a font's PostScript name, and its longest. */
const POSTSCRIPT_NAME = 6;
const MAX_NAME_LENGTH = 63;

/** `OS/2` `fsType`: the bits that say what embedding is allowed. */
const EMBEDDING_LEVEL = 0x000f;
const RESTRICTED = 0x0002;
const NO_SUBSETTING = 0x0100;
const BITMAPS_ONLY = 0x0200;

/** The tables a subset keeps as they are, where a font has them. */
const COPIED_TABLES = ["OS/2", "cvt ", "fpgm", "prep"] as const;

/**
 * What a font says of itself, in thousandths of its size but for the angle,
 * which is in degrees.
 */
export interface TrueTypeMetrics {
  /** The PostScript name, such as `NotoSans-Regular`. */
  readonly name: string;
  readonly ascent: number;
  /** Negative, as it is below the baseline. */
  readonly descent: number;
  readonly capHeight: number;
  readonly italicAngle: number;
  /** Left, bottom, right and top of all the glyphs, laid over each other. */
  readonly boundingBox: readonly [number, number, number, number];
}

/** A TrueType font the app supplied. */
export interface TrueTypeFont {
  readonly origin: FontOrigin;
  readonly metrics: TrueTypeMetrics;
  /** The glyph for a code point: `MISSING_GLYPH` if the font has none. */
  readonly glyphOf: CharacterMap;
  /** How wide a glyph is, in thousandths of the font's size. */
  readonly advanceOf: (glyph: number) => number;
  /**
   * A font file with the missing glyph as its glyph 0, then `glyphs` in the
   * order given, from 1. A glyph listed twice is there twice.
   */
  readonly subset: (glyphs: readonly number[]) => Uint8Array;
}

/** The `head` table's own statements. */
function readHead(head: FontTable) {
  if (head.uint32(12) !== HEAD_MAGIC) {
    throw head.damaged("does not have the number that marks one");
  }
  const unitsPerEm = head.uint16(18);
  if (unitsPerEm < MIN_UNITS || unitsPerEm > MAX_UNITS) {
    throw head.damaged(`gives the size as ${String(unitsPerEm)} units`);
  }
  const offsetFormat = head.uint16(50);
  if (offsetFormat > 1) {
    throw head.damaged(
      `gives the unknown offset format ${String(offsetFormat)}`,
    );
  }
  return {
    unitsPerEm,
    hasLongOffsets: offsetFormat === 1,
    boundingBox: [
      head.int16(36),
      head.int16(38),
      head.int16(40),
      head.int16(42),
    ] as const,
  };
}

/**
 * Reads `hmtx`: a full metric for each glyph up to a number `hhea` gives, and
 * for the rest, which are all as wide as the last of those, a bearing only.
 */
function readMetrics(
  hhea: FontTable,
  hmtx: FontTable,
  glyphCount: number,
): (glyph: number) => HorizontalMetric {
  const full = hhea.uint16(34);
  if (full < 1 || full > glyphCount) {
    throw hhea.damaged(
      `gives ${String(full)} widths for ${String(glyphCount)} glyphs`,
    );
  }
  const bearings = hmtx.from(full * 4);
  bearings.slice(0, (glyphCount - full) * 2);
  return (glyph) =>
    glyph < full
      ? {
          advance: hmtx.uint16(glyph * 4),
          leftSideBearing: hmtx.int16(glyph * 4 + 2),
        }
      : {
          advance: hmtx.uint16((full - 1) * 4),
          leftSideBearing: bearings.int16((glyph - full) * 2),
        };
}

/** The font's PostScript name, or `undefined` if it has none. */
function readName(name: FontTable): string | undefined {
  const count = name.uint16(2);
  const strings = name.from(name.uint16(4));
  for (let index = 0; index < count; index += 1) {
    const record = 6 + index * 12;
    if (name.uint16(record + 6) !== POSTSCRIPT_NAME) continue;
    const bytes = strings.slice(
      name.uint16(record + 10),
      name.uint16(record + 8),
    );
    // Such a name is ASCII, in one byte a character or in UTF-16, where the
    // other byte is 0 and so dropped with everything else that is not a letter.
    const text = Array.from(bytes, (byte) => String.fromCharCode(byte))
      .join("")
      .replace(/[^!-~]/g, "")
      .slice(0, MAX_NAME_LENGTH);
    if (text !== "") return text;
  }
  return undefined;
}

/** Refuses a font whose maker does not allow what a PDF does with it. */
function checkEmbedding(
  os2: FontTable,
  origin: FontOrigin,
  name: string | undefined,
): void {
  const permission = os2.uint16(8);
  // The two further restrictions came with version 2 of the table.
  const restrictions = os2.uint16(0) >= 2 ? permission : 0;
  let refusal: string | undefined;
  if ((permission & EMBEDDING_LEVEL) === RESTRICTED) {
    refusal = "does not allow embedding";
  } else if ((restrictions & NO_SUBSETTING) !== 0) {
    refusal = "does not allow embedding only the characters used";
  } else if ((restrictions & BITMAPS_ONLY) !== 0) {
    refusal = "does not allow embedding its outlines";
  }
  if (refusal === undefined) return;
  throw fontError(
    "font-embedding-forbidden",
    origin,
    `${refusal} (OS/2 fsType ${String(permission)}), so it cannot be used in a PDF. ` +
      "Use a font whose licence allows it.",
    name === undefined ? {} : { name },
  );
}

function readCapHeight(os2: FontTable | undefined, ascender: number): number {
  const stated = os2 !== undefined && os2.uint16(0) >= 2 ? os2.int16(88) : 0;
  return stated > 0 ? stated : ascender * CAP_HEIGHT_RATIO;
}

/** A copy of a table's first `length` bytes with some 16-bit numbers set. */
function rewritten(
  table: FontTable,
  length: number,
  numbers: Readonly<Record<number, number>>,
): Uint8Array {
  // Not with its own `slice`, which in Node's `Buffer` does not copy.
  const copy = new Uint8Array(table.slice(0, length));
  const view = new DataView(copy.buffer);
  for (const [offset, value] of Object.entries(numbers)) {
    view.setUint16(Number(offset), value);
  }
  return copy;
}

/**
 * Reads a TrueType font file. Throws a `PdfExportError` that names the
 * problem for a file that is damaged, of another kind, or not to be embedded;
 * a damaged outline is only met by `subset`.
 */
export function readTrueTypeFont(
  bytes: Uint8Array,
  origin: FontOrigin,
): TrueTypeFont {
  const file = openFontFile(bytes, origin);
  const nameTable = file.optionalTable("name");
  const name = nameTable && readName(nameTable);
  const os2 = file.optionalTable("OS/2");
  if (os2 !== undefined) checkEmbedding(os2, origin, name);

  const head = file.table("head", HEAD_BYTES);
  const { unitsPerEm, hasLongOffsets, boundingBox } = readHead(head);
  const maxp = file.table("maxp", MAXP_BYTES);
  const glyphCount = maxp.uint16(4);
  if (glyphCount === 0) throw maxp.damaged("counts no glyphs");
  const hhea = file.table("hhea", HHEA_BYTES);
  const metricOf = readMetrics(hhea, file.table("hmtx"), glyphCount);
  const glyphs = readGlyphs({
    glyf: file.table("glyf"),
    loca: file.table("loca"),
    hasLongOffsets,
    glyphCount,
    origin,
  });

  const scaled = (units: number) => (units * UNITS_PER_EM) / unitsPerEm;
  const ascender = hhea.int16(4);
  const post = file.optionalTable("post");
  const [left, bottom, right, top] = boundingBox;

  return {
    origin,
    metrics: {
      name: name ?? "Font",
      ascent: scaled(ascender),
      descent: scaled(hhea.int16(6)),
      capHeight: scaled(readCapHeight(os2, ascender)),
      italicAngle:
        post === undefined ? 0 : post.int16(4) + post.uint16(6) / 0x10000,
      boundingBox: [scaled(left), scaled(bottom), scaled(right), scaled(top)],
    },
    glyphOf: readCharacterMap(file.table("cmap"), glyphCount, origin),
    advanceOf: (glyph) => scaled(metricOf(glyph).advance),
    subset: (chosen) => {
      const { count, glyf, loca, hmtx } = subsetGlyphs([0, ...chosen], {
        glyphs,
        metricOf,
        origin,
      });
      const tables = new Map([
        ["glyf", glyf],
        ["loca", loca],
        ["hmtx", hmtx],
        ["head", rewritten(head, HEAD_BYTES, { 50: 1 })],
        ["hhea", rewritten(hhea, HHEA_BYTES, { 34: count })],
        ["maxp", rewritten(maxp, MAXP_BYTES, { 4: count })],
      ]);
      for (const tag of COPIED_TABLES) {
        const table = file.optionalTable(tag);
        if (table !== undefined) {
          tables.set(tag, table.slice(0, table.length));
        }
      }
      return buildFontFile(tables);
    },
  };
}

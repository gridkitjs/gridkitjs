import { fontError, type FontOrigin } from "../errors";
import type { Glyphs } from "./glyphs";

/** The most glyphs a font can have, as their numbers have 16 bits. */
export const MAX_GLYPHS = 0xffff;

/** How deep the parts of composite glyphs may be nested. */
const MAX_NESTING = 8;

/**
 * The most bytes a subset's outlines may take: several times the largest
 * fonts there are. A damaged file could otherwise ask for one huge outline
 * to be copied for each of thousands of characters.
 */
const MAX_OUTLINE_BYTES = 64 * 1024 * 1024;

/** Outlines start at a multiple of this. */
const ALIGNMENT = 4;

const METRIC_BYTES = 4;

/** How wide a glyph is and where its outline starts, in the font's units. */
export interface HorizontalMetric {
  readonly advance: number;
  readonly leftSideBearing: number;
}

/** The tables that hold a subset's glyphs, and how many there are. */
export interface SubsetGlyphs {
  readonly count: number;
  readonly glyf: Uint8Array;
  /** In the long format. */
  readonly loca: Uint8Array;
  /** With a full metric for every glyph. */
  readonly hmtx: Uint8Array;
}

/**
 * The glyphs of a subset by their new numbers: `coded` in its own order, a
 * glyph as often as it is there, then the parts these are made of. With the
 * new number of each.
 */
function chooseGlyphs(
  coded: readonly number[],
  glyphs: Glyphs,
  origin: FontOrigin,
): {
  readonly chosen: readonly number[];
  readonly numbers: Map<number, number>;
} {
  const chosen = [...coded];
  const numbers = new Map<number, number>();
  chosen.forEach((glyph, number) => {
    if (!numbers.has(glyph)) numbers.set(glyph, number);
  });

  let level = new Set(coded);
  for (let depth = 0; level.size > 0; depth += 1) {
    if (depth > MAX_NESTING) {
      throw fontError(
        "font-invalid",
        origin,
        `is damaged: it has a glyph made of itself, or of parts nested more than ${String(MAX_NESTING)} deep.`,
      );
    }
    const parts = new Set<number>();
    for (const glyph of level) {
      for (const part of glyphs.parts(glyph)) parts.add(part.glyph);
    }
    for (const part of parts) {
      if (numbers.has(part)) continue;
      numbers.set(part, chosen.length);
      chosen.push(part);
    }
    level = parts;
  }
  return { chosen, numbers };
}

/** Cuts a font's glyphs down to those `coded` lists, renumbered from 0. */
export function subsetGlyphs(
  coded: readonly number[],
  {
    glyphs,
    metricOf,
    origin,
  }: {
    readonly glyphs: Glyphs;
    readonly metricOf: (glyph: number) => HorizontalMetric;
    readonly origin: FontOrigin;
  },
): SubsetGlyphs {
  const { chosen, numbers } = chooseGlyphs(coded, glyphs, origin);
  const count = chosen.length;
  if (count > MAX_GLYPHS) {
    throw fontError(
      "font-unsupported",
      origin,
      `would need ${String(count)} glyphs in the file, more than the ${String(MAX_GLYPHS)} one font can have.`,
    );
  }

  const loca = new DataView(new ArrayBuffer((count + 1) * 4));
  let length = 0;
  chosen.forEach((glyph, number) => {
    loca.setUint32(number * 4, length);
    const size = glyphs.outline(glyph).length;
    length += Math.ceil(size / ALIGNMENT) * ALIGNMENT;
    if (length > MAX_OUTLINE_BYTES) {
      throw fontError(
        "font-invalid",
        origin,
        "is damaged: the outlines of the characters used are too large.",
      );
    }
  });
  loca.setUint32(count * 4, length);

  const glyf = new Uint8Array(length);
  const outlines = new DataView(glyf.buffer);
  const hmtx = new DataView(new ArrayBuffer(count * METRIC_BYTES));
  chosen.forEach((glyph, number) => {
    const start = loca.getUint32(number * 4);
    glyf.set(glyphs.outline(glyph), start);
    for (const part of glyphs.parts(glyph)) {
      outlines.setUint16(start + part.offset, numbers.get(part.glyph) ?? 0);
    }
    const { advance, leftSideBearing } = metricOf(glyph);
    hmtx.setUint16(number * METRIC_BYTES, advance);
    hmtx.setInt16(number * METRIC_BYTES + 2, leftSideBearing);
  });

  return {
    count,
    glyf,
    loca: new Uint8Array(loca.buffer),
    hmtx: new Uint8Array(hmtx.buffer),
  };
}

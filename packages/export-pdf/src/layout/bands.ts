import type { ColumnAlignment } from "@gridkitjs/core";

import {
  lineHeightOf,
  type PlacedLine,
  placeLines,
  type TextStyle,
  wrapText,
} from "./text";

/** A line of text at the top or the foot of a page, ready to be drawn. */
export interface Band {
  readonly left?: string | undefined;
  readonly center?: string | undefined;
  readonly right?: string | undefined;
}

export interface PlacedBand {
  readonly height: number;
  /** From the band's top left corner. */
  readonly lines: readonly PlacedLine[];
}

const SLOTS = ["left", "center", "right"] as const satisfies ColumnAlignment[];

/**
 * Lays out a band. Its texts share the width equally and wrap in their part
 * of it, so they never run into each other.
 */
export function placeBand(
  band: Band,
  style: TextStyle,
  width: number,
): PlacedBand {
  const used = SLOTS.flatMap((slot) => {
    const text = band[slot];
    return text === undefined || text === "" ? [] : [{ slot, text }];
  });
  const slotWidth = width / used.length;
  const slots = used.map(({ slot, text }, index) => {
    const lines = wrapText(text, style, slotWidth);
    const box = { x: index * slotWidth, top: 0, width: slotWidth };
    return {
      height: lines.length * lineHeightOf(style),
      lines: placeLines(lines, style, slot, box),
    };
  });
  return {
    height: Math.max(0, ...slots.map((slot) => slot.height)),
    lines: slots.flatMap((slot) => slot.lines),
  };
}

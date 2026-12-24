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
 * of it, so they never run into each other. A text in the center has the
 * middle third of the page beside any other, so that it is in the center of
 * the page.
 */
export function placeBand(
  band: Band,
  style: TextStyle,
  width: number,
): PlacedBand {
  const { left = "", center = "", right = "" } = band;
  const texts = { left, center, right };
  const used = SLOTS.filter((slot) => texts[slot] !== "");
  const shared = center !== "" && used.length > 1 ? SLOTS : used;
  const slotWidth = width / shared.length;
  const slots = shared.map((slot, index) => {
    const text = texts[slot];
    const lines = text === "" ? [] : wrapText(text, style, slotWidth);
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

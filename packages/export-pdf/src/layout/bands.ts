import type { ColumnAlignment } from "@gridkitjs/core";

import { type ImageBox, type PlacedImage, placeImage } from "./image";
import {
  lineHeightOf,
  type PlacedLine,
  placeLines,
  textLines,
  type TextStyle,
  wrapText,
} from "./text";

/** What a part of a band holds: a text, ready to be drawn, or an image. */
export type BandSlot = string | ImageBox;

/** What is at the top or the foot of a page. */
export interface Band {
  readonly left?: BandSlot | undefined;
  readonly center?: BandSlot | undefined;
  readonly right?: BandSlot | undefined;
}

export interface PlacedBand {
  readonly height: number;
  /** From the band's top left corner. */
  readonly lines: readonly PlacedLine[];
  readonly images: readonly PlacedImage[];
}

const SLOTS = ["left", "center", "right"] as const satisfies ColumnAlignment[];

/** Lays out what is in a part of a band, from its top left corner. */
function placeSlot(
  slot: BandSlot,
  style: TextStyle,
  alignment: ColumnAlignment,
  { x, width }: { readonly x: number; readonly width: number },
): PlacedBand {
  if (slot === "") return { height: 0, lines: [], images: [] };
  if (typeof slot === "string") {
    const lines = textLines(slot, wrapText(slot, style, width));
    return {
      height: lines.length * lineHeightOf(style),
      lines: placeLines(lines, style, alignment, { x, top: 0, width }),
      images: [],
    };
  }
  const { height } = slot;
  const alignments = { alignment, verticalAlignment: "top" } as const;
  const image = placeImage(slot, { x, top: 0, width, height }, alignments);
  return { height, lines: [], images: [image] };
}

/**
 * Lays out a band. What is in it shares the width equally, and texts wrap in
 * their part of it, so nothing runs into anything else. What is in the center
 * has the middle third of the page beside any other, so that it is in the
 * center of the page.
 */
export function placeBand(
  band: Band,
  style: TextStyle,
  width: number,
): PlacedBand {
  const { left = "", center = "", right = "" } = band;
  const parts = { left, center, right };
  const used = SLOTS.filter((slot) => parts[slot] !== "");
  const shared = center !== "" && used.length > 1 ? SLOTS : used;
  const slotWidth = width / shared.length;
  const slots = shared.map((slot, index) =>
    placeSlot(parts[slot], style, slot, {
      x: index * slotWidth,
      width: slotWidth,
    }),
  );
  return {
    height: Math.max(0, ...slots.map((slot) => slot.height)),
    lines: slots.flatMap((slot) => slot.lines),
    images: slots.flatMap((slot) => slot.images),
  };
}

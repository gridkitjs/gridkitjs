import type { ColumnAlignment } from "@gridkitjs/core";

import { LEFT_SHARES, TOP_SHARES, type VerticalAlignment } from "./text";

/** An image to find a place for, which knows no more of it than its number. */
export interface ImageBox {
  /** The caller's number for it. */
  readonly image: number;
  /** The most it takes, in points; all of the width it can have by default. */
  readonly width: number | undefined;
  readonly height: number;
  /** What it shows, in words, or `""` if it is there for its looks alone. */
  readonly alt: string;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** A part of a page, from its top left corner. */
export interface Area extends Size {
  readonly x: number;
  readonly top: number;
}

/** Where in its room something smaller is. */
export interface Alignments {
  readonly alignment: ColumnAlignment;
  readonly verticalAlignment: VerticalAlignment;
}

/** An image with the part of a page it can fill. */
export interface PlacedImage extends Alignments {
  readonly image: number;
  readonly area: Area;
}

function alignIn(
  room: Area,
  { width, height }: Size,
  { alignment, verticalAlignment }: Alignments,
): Area {
  return {
    x: room.x + (room.width - width) * LEFT_SHARES[alignment],
    top: room.top + (room.height - height) * TOP_SHARES[verticalAlignment],
    width,
    height,
  };
}

/** Gives an image its part of a room, none of it outside. */
export function placeImage(
  { image, width = Infinity, height }: ImageBox,
  room: Area,
  { alignment, verticalAlignment }: Alignments,
): PlacedImage {
  const alignments = { alignment, verticalAlignment };
  const size = {
    width: Math.min(width, room.width),
    height: Math.min(height, room.height),
  };
  return { image, area: alignIn(room, size, alignments), ...alignments };
}

/**
 * Where an image is drawn once its size in pixels is known: as large as its
 * area allows with nothing cut or stretched.
 */
export function fitImage(placed: PlacedImage, pixels: Size): Area {
  const { area } = placed;
  const scale = Math.min(
    area.width / pixels.width,
    area.height / pixels.height,
  );
  const size = { width: pixels.width * scale, height: pixels.height * scale };
  return alignIn(area, size, placed);
}

import type { ImageColors, ImageData } from "../document/images";
import { readOrientation } from "./exif";
import { hasText, type ImageReader } from "./imageReader";

/** The second byte of each marker read here (ITU T.81 table B.1). */
const START_OF_SCAN = 0xda;
const END_OF_IMAGE = 0xd9;
const EXIF = 0xe1;
const ADOBE = 0xee;

/** Frames of the kinds that a PDF reader draws: baseline and progressive. */
const FRAMES: ReadonlySet<number> = new Set([0xc0, 0xc1, 0xc2]);

/** Lossless and hierarchical frames, and those in arithmetic coding. */
const OTHER_FRAMES: ReadonlySet<number> = new Set([
  0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

/** Whether a marker stands alone, with no length and nothing after it. */
function isAlone(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8);
}

interface Frame {
  readonly width: number;
  readonly height: number;
  readonly componentCount: number;
}

/** A frame header, from its first byte after the length. */
function readFrame(file: ImageReader, offset: number): Frame {
  const bits = file.uint8(offset);
  if (bits !== 8) {
    throw file.unsupported(
      `is a JPEG of ${String(bits)} bits to a sample. A PDF can hold those of 8.`,
    );
  }
  const height = file.uint16(offset + 1);
  const width = file.uint16(offset + 3);
  if (width === 0 || height === 0) throw file.damaged("it has no size");
  return { width, height, componentCount: file.uint8(offset + 5) };
}

/** Where the marker after a scan's data is, which has no length of its own. */
function endOfScan(file: ImageReader, start: number): number {
  let offset = start;
  for (;;) {
    const found = file.bytes.indexOf(0xff, offset);
    // Reading past the end is what a file cut short ends in.
    const next = file.uint8((found === -1 ? file.bytes.length : found) + 1);
    // A 0xff in the data has a 0 after it, and restarts are a part of it.
    if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) return found;
    offset = found + 2;
  }
}

function colorsOf(
  file: ImageReader,
  { componentCount }: Frame,
  isAdobe: boolean,
): ImageColors {
  switch (componentCount) {
    case 1:
      return { kind: "gray" };
    case 3:
      return { kind: "rgb" };
    case 4:
      return { kind: "cmyk", isInverted: isAdobe };
    default:
      throw file.damaged(`it has ${String(componentCount)} colors to a pixel`);
  }
}

/**
 * Reads a JPEG, which a PDF holds as it is. Its headers say what it draws, and
 * its data is only followed to its end, to find a file that was cut short.
 */
export function readJpeg(file: ImageReader): ImageData {
  let frame: Frame | undefined;
  /** The frame, once there is data of it. */
  let drawn: Frame | undefined;
  let isAdobe = false;
  let axes: ImageData["axes"];
  let offset = 0;

  for (;;) {
    if (file.uint8(offset) !== 0xff) {
      throw file.damaged(`it has no marker at byte ${String(offset)}`);
    }
    const marker = file.uint8(offset + 1);
    // Any number of 0xff may stand before a marker.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    offset += 2;
    if (marker === END_OF_IMAGE) break;
    if (isAlone(marker)) continue;

    const segment = file.slice(offset, Math.max(2, file.uint16(offset)));
    if (FRAMES.has(marker)) {
      frame ??= readFrame(file, offset + 2);
    } else if (OTHER_FRAMES.has(marker)) {
      throw file.unsupported(
        "is a JPEG of a rare kind that PDF readers do not draw. Save it as an ordinary JPEG.",
      );
    } else if (marker === ADOBE) {
      isAdobe ||= hasText(segment, 2, "Adobe");
    } else if (marker === EXIF) {
      axes ??= readOrientation(segment.subarray(2));
    }
    offset += segment.length;
    if (marker === START_OF_SCAN) {
      if (frame === undefined) throw file.damaged("it has no frame header");
      drawn = frame;
      offset = endOfScan(file, offset);
    }
  }

  if (drawn === undefined) throw file.damaged("it has no picture");
  const { width, height } = drawn;
  return {
    width,
    height,
    axes,
    colors: colorsOf(file, drawn, isAdobe),
    bitsPerSample: 8,
    encoding: "jpeg",
    data: file.bytes,
  };
}

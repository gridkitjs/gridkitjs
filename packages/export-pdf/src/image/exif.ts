import type { ImageAxes } from "../document/images";
import { hasText } from "./imageReader";

/** The orientations of the TIFF specification's section 8, from 1 to 8. */
const ORIENTATIONS: readonly ImageAxes[] = [
  [1, 0, 0, 1],
  [-1, 0, 0, 1],
  [-1, 0, 0, -1],
  [1, 0, 0, -1],
  [0, -1, -1, 0],
  [0, -1, 1, 0],
  [0, 1, 1, 0],
  [0, 1, -1, 0],
];

const ORIENTATION_TAG = 0x0112;
const SHORT = 3;

/** Bytes in an entry of a TIFF directory: tag, type, count and value. */
const ENTRY_BYTES = 12;

/** What the Exif data in a segment starts with, and a TIFF file follows. */
const EXIF = "Exif\0\0";

/**
 * Which way a camera was held, from the content of a JPEG's `APP1` segment.
 * `undefined` if it does not say so, or not in a way that makes sense: a
 * picture is no worse for damaged notes about it.
 */
export function readOrientation(segment: Uint8Array): ImageAxes | undefined {
  if (!hasText(segment, 0, EXIF)) return undefined;
  const tiff = segment.subarray(EXIF.length);
  const isLittleEndian = hasText(tiff, 0, "II");
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.length);
  // What is past the end is 0, which is no tag's number.
  const uint16 = (offset: number) =>
    offset + 2 > tiff.length ? 0 : view.getUint16(offset, isLittleEndian);
  const uint32 = (offset: number) =>
    offset + 4 > tiff.length ? 0 : view.getUint32(offset, isLittleEndian);

  const directory = uint32(4);
  const count = uint16(directory);
  for (let index = 0; index < count; index += 1) {
    const entry = directory + 2 + index * ENTRY_BYTES;
    if (uint16(entry) === ORIENTATION_TAG && uint16(entry + 2) === SHORT) {
      return ORIENTATIONS[uint16(entry + 8) - 1];
    }
  }
  return undefined;
}

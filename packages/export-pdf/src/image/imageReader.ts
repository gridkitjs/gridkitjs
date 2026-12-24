import { imageError, type ImageOrigin, type PdfExportError } from "../errors";

/**
 * An image file, whose lengths may be wrong or hostile: every read past its
 * end is an `image-invalid` error. Numbers are big-endian.
 */
export interface ImageReader {
  readonly bytes: Uint8Array;
  readonly uint8: (offset: number) => number;
  readonly uint16: (offset: number) => number;
  readonly uint32: (offset: number) => number;
  /** The bytes from `offset`, not copied. */
  readonly slice: (offset: number, length: number) => Uint8Array;
  /** The error for a broken file. `problem` completes its sentence. */
  readonly damaged: (problem: string, cause?: unknown) => PdfExportError;
  /** The error for a sound file that a PDF cannot hold. */
  readonly unsupported: (problem: string) => PdfExportError;
}

export function createImageReader(
  bytes: Uint8Array,
  origin: ImageOrigin,
): ImageReader {
  const { length } = bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, length);

  const damaged = (problem: string, cause?: unknown) =>
    imageError("image-invalid", origin, `is damaged: ${problem}.`, cause);

  const checked = (offset: number, size: number) => {
    if (offset + size > length) {
      throw damaged(`it ends at byte ${String(length)}, in the middle`);
    }
    return offset;
  };

  return {
    bytes,
    uint8: (offset) => view.getUint8(checked(offset, 1)),
    uint16: (offset) => view.getUint16(checked(offset, 2)),
    uint32: (offset) => view.getUint32(checked(offset, 4)),
    slice: (offset, size) =>
      bytes.subarray(checked(offset, size), offset + size),
    damaged,
    unsupported: (problem) => imageError("image-invalid", origin, problem),
  };
}

/** Whether `bytes` have the characters of `text` at `offset`. */
export function hasText(
  bytes: Uint8Array,
  offset: number,
  text: string,
): boolean {
  return Array.from(text).every(
    (character, index) => bytes[offset + index] === character.charCodeAt(0),
  );
}

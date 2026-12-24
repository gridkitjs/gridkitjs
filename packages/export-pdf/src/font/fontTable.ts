import { fontError, type FontOrigin, type PdfExportError } from "../errors";

/**
 * Part of a font file, whose offsets and counts may be wrong or hostile:
 * every read outside it is a `font-invalid` error. Numbers are big-endian,
 * and offsets are from the part's own start.
 */
export interface FontTable {
  readonly length: number;
  readonly uint8: (offset: number) => number;
  readonly uint16: (offset: number) => number;
  readonly int16: (offset: number) => number;
  readonly uint32: (offset: number) => number;
  /** The bytes from `offset`, not copied. */
  readonly slice: (offset: number, length: number) => Uint8Array;
  /** What follows `offset`, as a table of its own. */
  readonly from: (offset: number) => FontTable;
  /** The error for what the table says. `problem` completes its sentence. */
  readonly damaged: (problem: string) => PdfExportError;
}

/** `name` is what messages call the part: `its "glyf" table`. */
export function createFontTable(
  name: string,
  bytes: Uint8Array,
  origin: FontOrigin,
): FontTable {
  const { length } = bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, length);

  const damaged = (problem: string) =>
    fontError("font-invalid", origin, `is damaged: ${name} ${problem}.`);

  const checked = (offset: number, size: number) => {
    if (offset < 0 || offset + size > length) {
      throw damaged(
        `ends at byte ${String(length)}, before what it should hold at byte ${String(offset)}`,
      );
    }
    return offset;
  };

  const slice = (offset: number, size: number) =>
    bytes.subarray(checked(offset, size), offset + size);

  return {
    length,
    uint8: (offset) => view.getUint8(checked(offset, 1)),
    uint16: (offset) => view.getUint16(checked(offset, 2)),
    int16: (offset) => view.getInt16(checked(offset, 2)),
    uint32: (offset) => view.getUint32(checked(offset, 4)),
    slice,
    from: (offset) =>
      createFontTable(name, bytes.subarray(checked(offset, 0)), origin),
    damaged,
  };
}

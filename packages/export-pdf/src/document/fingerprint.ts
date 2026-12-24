import type { Slicer } from "../platform";
import { hexString, type PdfValue } from "./objects";

/** Odd multipliers with well-mixed bits, one per lane of the hash. */
const MULTIPLIERS = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f] as const;

/** Bytes hashed between two chances to pause, as one image can be megabytes. */
const BYTES_PER_PAUSE = 64 * 1024;

/**
 * The 16 bytes that identify a file by its contents, for its `ID`: a hash that
 * tells one file from another and secures nothing. The platform's own digests
 * are missing from pages served over plain HTTP.
 */
export async function fingerprintOf(
  parts: readonly Uint8Array[],
  slicer: Slicer,
): Promise<PdfValue> {
  let [a, b, c, d]: [number, number, number, number] = [1, 2, 3, 4];
  for (const part of parts) {
    for (let start = 0; start < part.length; start += BYTES_PER_PAUSE) {
      for (const byte of part.subarray(start, start + BYTES_PER_PAUSE)) {
        a = Math.imul(a ^ byte, MULTIPLIERS[0]);
        b = Math.imul(b ^ byte, MULTIPLIERS[1]);
        c = Math.imul(c ^ byte, MULTIPLIERS[2]);
        d = Math.imul(d ^ byte, MULTIPLIERS[3]);
      }
      await slicer.pause();
    }
  }
  return hexString(
    [a, b, c, d].flatMap((lane) => [
      lane >>> 24,
      (lane >>> 16) & 0xff,
      (lane >>> 8) & 0xff,
      lane & 0xff,
    ]),
  );
}

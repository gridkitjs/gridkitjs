import { hexString, type PdfValue } from "./objects";

/** Odd multipliers with well-mixed bits, one per lane of the hash. */
const MULTIPLIERS = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f] as const;

/** Identifies a file by its contents. */
export interface Fingerprint {
  readonly add: (bytes: Uint8Array) => void;
  /** The 16 bytes that identify everything added so far. */
  readonly value: () => PdfValue;
}

/**
 * A 128-bit hash for the file's `ID`, which tells one file from another and
 * secures nothing. The platform's own digests are asynchronous and missing
 * from pages served over plain HTTP.
 */
export function createFingerprint(): Fingerprint {
  let [a, b, c, d]: [number, number, number, number] = [1, 2, 3, 4];
  return {
    add: (bytes) => {
      for (const byte of bytes) {
        a = Math.imul(a ^ byte, MULTIPLIERS[0]);
        b = Math.imul(b ^ byte, MULTIPLIERS[1]);
        c = Math.imul(c ^ byte, MULTIPLIERS[2]);
        d = Math.imul(d ^ byte, MULTIPLIERS[3]);
      }
    },
    value: () =>
      hexString(
        [a, b, c, d].flatMap((lane) => [
          lane >>> 24,
          (lane >>> 16) & 0xff,
          (lane >>> 8) & 0xff,
          lane & 0xff,
        ]),
      ),
  };
}

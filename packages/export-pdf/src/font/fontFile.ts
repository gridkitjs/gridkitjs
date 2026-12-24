import { fontError, type FontOrigin } from "../errors";
import { createFontTable, type FontTable } from "./fontTable";

/** The two versions of a font file that holds TrueType outlines. */
const TRUETYPE = "\u0000\u0001\u0000\u0000";
const APPLE_TRUETYPE = "true";

/** Fonts in a form this reader does not take, by how their file starts. */
const UNSUPPORTED: Readonly<Record<string, string>> = {
  OTTO:
    "has CFF (PostScript) outlines, as .otf files usually do. " +
    "Supply the TrueType (.ttf) file of the same family.",
  wOF2: "is a web font (.woff2). Supply the .ttf file it was made from.",
  wOFF: "is a web font (.woff). Supply the .ttf file it was made from.",
  ttcf:
    "is a collection (.ttc) of several fonts. " +
    "Supply one of them as a .ttf file.",
};

const HEADER_BYTES = 12;
const RECORD_BYTES = 16;

/** Tables start at a multiple of this. */
const ALIGNMENT = 4;

/** Where `head` holds the number that makes the whole file sum to `FILE_SUM`. */
const CHECKSUM_ADJUSTMENT = 8;
const FILE_SUM = 0xb1b0afba;

/** The tables of a font file, by their four-character tags. */
export interface FontFile {
  /** A table the font must have, at least `length` bytes long. */
  readonly table: (tag: string, length?: number) => FontTable;
  readonly optionalTable: (tag: string) => FontTable | undefined;
}

function latin1(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes);
}

function checkVersion(bytes: Uint8Array, origin: FontOrigin): void {
  if (bytes.length === 0) throw fontError("font-invalid", origin, "is empty.");
  const version = latin1(bytes.subarray(0, 4));
  if (version === TRUETYPE || version === APPLE_TRUETYPE) return;
  throw fontError(
    "font-unsupported",
    origin,
    UNSUPPORTED[version] ??
      (origin.url === undefined
        ? "is not a TrueType (.ttf) file."
        : "is not a TrueType (.ttf) file: the address probably answered with something else, such as a web page."),
  );
}

/** Finds the tables of a TrueType file, and refuses any other kind. */
export function openFontFile(bytes: Uint8Array, origin: FontOrigin): FontFile {
  checkVersion(bytes, origin);
  const directory = createFontTable("its table directory", bytes, origin);
  const tables = new Map<string, FontTable>();
  const count = directory.uint16(4);
  for (let index = 0; index < count; index += 1) {
    const record = HEADER_BYTES + index * RECORD_BYTES;
    const tag = latin1(directory.slice(record, 4));
    const offset = directory.uint32(record + 8);
    const length = directory.uint32(record + 12);
    if (offset + length > bytes.length) {
      throw directory.damaged(
        `places "${tag}" past the end of the file, which may have been cut short`,
      );
    }
    const table = bytes.subarray(offset, offset + length);
    tables.set(tag, createFontTable(`its "${tag}" table`, table, origin));
  }

  return {
    table: (tag, length = 0) => {
      const table = tables.get(tag);
      if (table === undefined) {
        throw directory.damaged(`has no "${tag}" table`);
      }
      table.slice(0, length);
      return table;
    },
    optionalTable: (tag) => tables.get(tag),
  };
}

function aligned(length: number): number {
  return Math.ceil(length / ALIGNMENT) * ALIGNMENT;
}

/** The sum of a part's 32-bit numbers, modulo 2^32. */
function checksum(view: DataView, start: number, length: number): number {
  let sum = 0;
  for (let offset = start; offset < start + length; offset += 4) {
    sum = (sum + view.getUint32(offset)) >>> 0;
  }
  return sum;
}

/** Writes a TrueType file of `tables`, one of which must be `head`. */
export function buildFontFile(
  tables: ReadonlyMap<string, Uint8Array>,
): Uint8Array {
  const sorted = [...tables].sort(([a], [b]) => (a < b ? -1 : 1));
  const start = HEADER_BYTES + sorted.length * RECORD_BYTES;
  const length = sorted.reduce(
    (total, [, table]) => total + aligned(table.length),
    start,
  );
  const file = new Uint8Array(length);
  const view = new DataView(file.buffer);

  // The last three numbers of the header describe a binary search of the
  // records that follow it.
  const depth = Math.floor(Math.log2(sorted.length));
  const searchRange = 2 ** depth * RECORD_BYTES;
  view.setUint32(0, 0x00010000);
  view.setUint16(4, sorted.length);
  view.setUint16(6, searchRange);
  view.setUint16(8, depth);
  view.setUint16(10, sorted.length * RECORD_BYTES - searchRange);

  let offset = start;
  let head = 0;
  sorted.forEach(([tag, table], index) => {
    file.set(table, offset);
    if (tag === "head") {
      head = offset;
      view.setUint32(head + CHECKSUM_ADJUSTMENT, 0);
    }
    const record = HEADER_BYTES + index * RECORD_BYTES;
    for (let position = 0; position < 4; position += 1) {
      view.setUint8(record + position, tag.charCodeAt(position));
    }
    view.setUint32(record + 4, checksum(view, offset, aligned(table.length)));
    view.setUint32(record + 8, offset);
    view.setUint32(record + 12, table.length);
    offset += aligned(table.length);
  });
  view.setUint32(
    head + CHECKSUM_ADJUSTMENT,
    (FILE_SUM - checksum(view, 0, length)) >>> 0,
  );
  return file;
}

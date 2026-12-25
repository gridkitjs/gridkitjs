import { crc32, deflateSync } from "node:zlib";

/**
 * A JPEG of 32 by 16 pixels, in four parts: red and green, and under those
 * blue and black.
 */
export const JPEG = new Uint8Array(
  Buffer.from(
    [
      "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB",
      "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEB",
      "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAAQACADAREA",
      "AhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAoICf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAY",
      "AQEAAwEAAAAAAAAAAAAAAAAACQoLCP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/",
      "AOL6Kdf4AUoIt2FeAg3bTC1gAwuoDuqAH//Z",
    ].join(""),
    "base64",
  ),
);

/** The content of the segment that a camera puts its notes in. */
export function exifOf(orientation: number, order: "II" | "MM" = "MM"): Buffer {
  const entries = [
    [0x0100, 3, 32],
    [0x0112, 3, orientation],
  ];
  const tiff = Buffer.alloc(8 + 2 + entries.length * 12 + 4);
  const isLittleEndian = order === "II";
  const put16 = (value: number, offset: number) =>
    isLittleEndian
      ? tiff.writeUInt16LE(value, offset)
      : tiff.writeUInt16BE(value, offset);
  const put32 = (value: number, offset: number) =>
    isLittleEndian
      ? tiff.writeUInt32LE(value, offset)
      : tiff.writeUInt32BE(value, offset);
  tiff.write(order, "latin1");
  put16(42, 2);
  put32(8, 4);
  put16(entries.length, 8);
  entries.forEach(([tag = 0, type = 0, value = 0], index) => {
    const entry = 10 + index * 12;
    put16(tag, entry);
    put16(type, entry + 2);
    put32(1, entry + 4);
    put16(value, entry + 8);
  });
  return Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
}

/** A JPEG with a segment of notes after its start. */
export function withNotes(jpeg: Uint8Array, notes: Uint8Array): Uint8Array {
  const head = Buffer.of(0xff, 0xe1, 0, 0);
  head.writeUInt16BE(notes.length + 2, 2);
  return new Uint8Array(
    Buffer.concat([jpeg.subarray(0, 2), head, notes, jpeg.subarray(2)]),
  );
}

/** The color types of a PNG. */
export const GRAY = 0;
export const RGB = 2;
export const PALETTE = 3;
export const GRAY_ALPHA = 4;
export const RGBA = 6;

const CHANNELS: Readonly<Record<number, number>> = {
  [GRAY]: 1,
  [RGB]: 3,
  [PALETTE]: 1,
  [GRAY_ALPHA]: 2,
  [RGBA]: 4,
};

export interface PngChoices {
  readonly width: number;
  readonly height: number;
  readonly type: number;
  readonly bits?: number;
  /** The samples of a pixel. */
  readonly pixel: (x: number, y: number) => readonly number[];
  readonly palette?: readonly number[];
  readonly transparency?: readonly number[];
  readonly interlace?: number;
  /** The filter of each row: all five in turn by default. */
  readonly filterOf?: (row: number) => number;
  /** Changes the rows before they are compressed. */
  readonly editRows?: (rows: Buffer) => Buffer;
}

export function chunk(type: string, content: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), content]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(content.length);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
}

export const PNG_SIGNATURE = Buffer.from("\x89PNG\r\n\x1a\n", "latin1");

function headerOf({
  width,
  height,
  bits = 8,
  type,
  interlace = 0,
}: Omit<PngChoices, "pixel">): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([bits, type, 0, 0, interlace], 8);
  return header;
}

/** The Paeth predictor, as the PNG specification's section 9.4 puts it. */
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function filterRow(
  filter: number,
  row: Buffer,
  above: Buffer,
  pixelBytes: number,
): Buffer {
  return Buffer.from(
    row.map((byte, index) => {
      const a = row[index - pixelBytes] ?? 0;
      const b = above[index] ?? 0;
      const c = above[index - pixelBytes] ?? 0;
      const expected = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter] ?? 0;
      return byte - expected;
    }),
  );
}

/** A PNG of the pixels asked for, its rows filtered as real ones are. */
export function makePng(choices: PngChoices): Uint8Array {
  const { width, height, type, bits = 8, pixel } = choices;
  const { filterOf = (row) => row % 5, editRows = (rows) => rows } = choices;
  const pixelBits = (CHANNELS[type] ?? 1) * bits;
  const rowBytes = Math.ceil((width * pixelBits) / 8);
  const pixelBytes = Math.max(1, pixelBits / 8);

  let above = Buffer.alloc(rowBytes);
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(rowBytes);
    const samples = Array.from({ length: width }, (_, x) => pixel(x, y)).flat();
    samples.forEach((sample, index) => {
      if (bits === 16) row.writeUInt16BE(sample, index * 2);
      else {
        const byte = Math.floor((index * bits) / 8);
        const shift = 8 - bits - ((index * bits) % 8);
        row[byte] = (row[byte] ?? 0) | (sample << shift);
      }
    });
    const filter = filterOf(y);
    rows.push(Buffer.of(filter), filterRow(filter, row, above, pixelBytes));
    above = row;
  }

  const data = deflateSync(editRows(Buffer.concat(rows)));
  // Cut in two, as an encoder that streams does.
  const middle = Math.floor(data.length / 2);
  const { palette, transparency } = choices;
  return new Uint8Array(
    Buffer.concat([
      PNG_SIGNATURE,
      chunk("IHDR", headerOf(choices)),
      ...(palette ? [chunk("PLTE", Buffer.from(palette))] : []),
      ...(transparency ? [chunk("tRNS", Buffer.from(transparency))] : []),
      chunk("IDAT", data.subarray(0, middle)),
      chunk("IDAT", data.subarray(middle)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

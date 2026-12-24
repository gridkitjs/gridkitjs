import { deflateSync } from "node:zlib";

import { afterAll, afterEach, describe, expect, test, vi } from "vitest";

import { PdfExportError } from "../src/errors";
import { readImageFile } from "../src/image/imageFile";
import { createSlicer, createStopper } from "../src/platform";
import {
  chunk,
  exifOf,
  GRAY,
  JPEG,
  makePng,
  PALETTE,
  PNG_SIGNATURE,
  type PngChoices,
  RGBA,
  withNotes,
} from "./support/imageFiles";

const slicer = createSlicer(createStopper().signal);
afterAll(slicer.close);
afterEach(() => {
  vi.unstubAllGlobals();
});

const ORIGIN = { place: { columnId: "photo", row: "17" }, url: "/17.png" };

const readFile = (bytes: Uint8Array) => readImageFile(bytes, ORIGIN, slicer);

/** Expects a typed error that names the image and its cell. */
async function expectRefused(bytes: Uint8Array, problem: string) {
  const error: unknown = await readFile(bytes).catch(
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(PdfExportError);
  expect(error).toMatchObject({ code: "image-invalid" });
  expect((error as Error).message).toContain(
    'The image "/17.png" (column "photo", row "17") ',
  );
  expect((error as Error).message).toContain(problem);
}

const text = (...parts: readonly string[]) =>
  new Uint8Array(Buffer.from(parts.join(""), "latin1"));

const PLAIN: PngChoices = {
  ...{ width: 5, height: 5, type: RGBA },
  pixel: (x, y) => [x * 50, y * 50, 0, 200],
};

/** A PNG of any chunks at all. */
const pngOf = (...chunks: readonly Buffer[]) =>
  new Uint8Array(Buffer.concat([PNG_SIGNATURE, ...chunks]));

function header(width: number, height: number, bits: number, type: number) {
  const content = Buffer.alloc(13);
  content.writeUInt32BE(width, 0);
  content.writeUInt32BE(height, 4);
  content.set([bits, type], 8);
  return chunk("IHDR", content);
}

const END = chunk("IEND", Buffer.alloc(0));

/** A JPEG with other bytes at the place of its frame header. */
function withFrame(change: (frame: Buffer) => void): Uint8Array {
  const copy = Buffer.from(JPEG);
  change(copy.subarray(copy.indexOf(Buffer.of(0xff, 0xc0))));
  return new Uint8Array(copy);
}

describe("formats", () => {
  test.each([
    ["a GIF", text("GIF89a", "\0".repeat(20))],
    ["a WebP", text("RIFF\0\0\0\0WEBPVP8 ")],
    ["an AVIF", text("\0\0\0\x20ftypavif", "\0".repeat(20))],
    ["a HEIC", text("\0\0\0\x20ftypheic", "\0".repeat(20))],
    ["a BMP", text("BM", "\0".repeat(20))],
    ["an SVG or a web page", text("<!doctype html><title>Sign in</title>")],
    ["of no kind it knows", text("hello")],
    ["of no kind it knows", new Uint8Array()],
  ])("%s is refused by its name", async (name, bytes) => {
    await expectRefused(
      bytes,
      `is ${name}. A PDF can hold JPEG and PNG images: convert it to one of those.`,
    );
  });

  test("an interlaced PNG is refused", async () => {
    await expectRefused(
      makePng({ ...PLAIN, interlace: 1 }),
      "is an interlaced PNG",
    );
  });

  test("a JPEG of a kind that readers do not draw is refused", async () => {
    const lossless = withFrame((frame) => frame.writeUInt8(0xc3, 1));
    await expectRefused(lossless, "is a JPEG of a rare kind");
    const deep = withFrame((frame) => frame.writeUInt8(12, 4));
    await expectRefused(deep, "is a JPEG of 12 bits to a sample");
  });
});

describe("a JPEG's headers", () => {
  /** A file of nothing but headers, which are all that is read. */
  const jpeg = (componentCount: number, ...segments: readonly Buffer[]) =>
    new Uint8Array(
      Buffer.concat([
        Buffer.of(0xff, 0xd8),
        ...segments,
        Buffer.of(0xff, 0xc2, 0, 8, 8, 0, 20, 0, 30, componentCount),
        Buffer.of(0xff, 0xda, 0, 2, 1, 0xff, 0, 2, 0xff, 0xd3, 3, 0xff, 0xff),
        Buffer.of(0xff, 0xd9),
      ]),
    );
  const ADOBE = Buffer.concat([
    Buffer.of(0xff, 0xee, 0, 14),
    Buffer.from("Adobe\0\0\0\0\0\0\0"),
  ]);

  test("give its size and its colors", async () => {
    const size = { width: 30, height: 20, encoding: "jpeg" };
    expect(await readFile(jpeg(1))).toMatchObject({
      ...size,
      colors: { kind: "gray" },
    });
    expect(await readFile(jpeg(3))).toMatchObject({
      ...size,
      colors: { kind: "rgb" },
    });
  });

  test("say when its inks are inverted, as Adobe writes them", async () => {
    expect((await readFile(jpeg(4))).colors).toEqual({
      kind: "cmyk",
      isInverted: false,
    });
    expect((await readFile(jpeg(4, ADOBE))).colors).toEqual({
      kind: "cmyk",
      isInverted: true,
    });
  });

  const TURNED = [0, -1, 1, 0];
  const axesWith = async (notes: Uint8Array) =>
    (await readFile(withNotes(JPEG, notes))).axes;

  test("say which way up it is, in either order of bytes", async () => {
    expect(await axesWith(exifOf(6, "MM"))).toEqual(TURNED);
    expect(await axesWith(exifOf(6, "II"))).toEqual(TURNED);
    expect((await readFile(JPEG)).axes).toBeUndefined();
  });

  test("leave it as it is where they are damaged", async () => {
    expect(await axesWith(exifOf(0))).toBeUndefined();
    expect(await axesWith(exifOf(9))).toBeUndefined();
    const notes = exifOf(6);
    for (let length = 0; length < notes.length - 14; length += 1) {
      expect(await axesWith(notes.subarray(0, length))).toBeUndefined();
    }
    for (let place = 0; place < notes.length; place += 1) {
      const axes = await axesWith(notes.with(place, 0xff));
      expect([undefined, TURNED]).toContainEqual(axes);
    }
  });

  test("of no known colors or no size are refused", async () => {
    await expectRefused(jpeg(2), "is damaged: it has 2 colors to a pixel");
    const flat = withFrame((frame) => frame.writeUInt16BE(0, 5));
    await expectRefused(flat, "is damaged: it has no size");
  });
});

describe("a damaged file", () => {
  test.each([
    ["PNG", makePng(PLAIN)],
    ["JPEG", JPEG],
  ])("%s is refused wherever it was cut short", async (_, bytes) => {
    for (let length = 12; length < bytes.length; length += 1) {
      await expectRefused(bytes.subarray(0, length), "is damaged: ");
    }
  });

  test("is read or refused with any byte of it changed", async () => {
    const palette = makePng({
      ...{ width: 9, height: 9, type: PALETTE, bits: 2 },
      pixel: (x, y) => [(x + y) % 4],
      palette: [0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255],
      transparency: [0, 128],
    });
    let refused = 0;
    let state = 1;
    for (const bytes of [makePng(PLAIN), palette, JPEG]) {
      for (let place = 0; place < bytes.length; place += 1) {
        state = (state * 48271) % 2147483647;
        const changed = bytes.with(place, state % 256);
        await readFile(changed).catch((error: unknown) => {
          expect(error).toBeInstanceOf(PdfExportError);
          refused += 1;
        });
      }
    }
    expect(refused).toBeGreaterThan(100);
  });

  test("cannot ask for more memory than an image can need", async () => {
    const most = 2 ** 32 - 1;
    const rows = chunk("IDAT", deflateSync(Buffer.alloc(100)));
    await expectRefused(
      pngOf(header(most, most, 16, RGBA), rows, END),
      "is too large, with 4294967295 by 4294967295 pixels",
    );
    await expectRefused(
      pngOf(header(1, most, 1, GRAY), rows, END),
      "is too large",
    );
    // A chunk that claims more than there is of the file.
    const long = Buffer.from(rows);
    long.writeUInt32BE(most, 0);
    await expectRefused(pngOf(header(1, 1, 8, GRAY), long), "is damaged");
  });

  test("is not inflated past the size it gives", async () => {
    const bomb = deflateSync(Buffer.alloc(50_000_000));
    const bytes = pngOf(header(2, 2, 8, GRAY), chunk("IDAT", bomb), END);
    let inflated = 0;
    const count = (
      piece: Uint8Array,
      output: TransformStreamDefaultController,
    ) => {
      inflated += piece.length;
      output.enqueue(piece);
    };
    const Inflating = DecompressionStream;
    vi.stubGlobal("DecompressionStream", function (format: CompressionFormat) {
      const { readable, writable } = new Inflating(format);
      const counter = new TransformStream({ transform: count });
      return { readable: readable.pipeThrough(counter), writable };
    });
    await expectRefused(bytes, "is damaged: its data cannot be read");

    expect(inflated).toBeGreaterThan(0);
    expect(inflated).toBeLessThan(5_000_000);
  });

  test.each([
    ["no header", pngOf(END), "it does not start with its header"],
    [
      "colors of no known type",
      pngOf(header(1, 1, 8, 5), END),
      "it has colors of type 5 in 8 bits",
    ],
    [
      "a depth its type cannot have",
      pngOf(header(1, 1, 4, RGBA), END),
      "it has colors of type 6 in 4 bits",
    ],
    ["no size", pngOf(header(0, 1, 8, GRAY), END), "it has no size"],
    ["no data", pngOf(header(1, 1, 8, GRAY), END), "its data cannot be read"],
    [
      "too few rows",
      makePng({ ...PLAIN, editRows: (rows) => rows.subarray(0, -1) }),
      "its data cannot be read",
    ],
    [
      "too many rows",
      makePng({ ...PLAIN, editRows: (rows) => Buffer.concat([rows, rows]) }),
      "its data cannot be read",
    ],
    [
      "a filter there is none of",
      makePng({ ...PLAIN, filterOf: () => 5 }),
      "its data cannot be read",
    ],
    [
      "no palette",
      makePng({ ...PLAIN, type: PALETTE, pixel: () => [0] }),
      "it has no palette of the right size",
    ],
    [
      "a palette larger than its samples reach",
      makePng({
        ...{ ...PLAIN, type: PALETTE, bits: 1, pixel: () => [0] },
        palette: [0, 0, 0, 1, 1, 1, 2, 2, 2],
      }),
      "it has no palette of the right size",
    ],
    [
      "half a transparent color",
      makePng({
        ...{ ...PLAIN, type: GRAY, pixel: () => [0] },
        transparency: [0],
      }),
      "its transparent color is not a whole one",
    ],
  ])("with %s is refused", async (_, bytes, problem) => {
    await expectRefused(bytes, `is damaged: ${problem}`);
  });
});

test("stopping is not taken for damage", async () => {
  const reason = new Error("The user left.");
  const controller = new AbortController();
  const stopped = createSlicer(controller.signal);
  controller.abort(reason);

  await expect(readImageFile(makePng(PLAIN), ORIGIN, stopped)).rejects.toBe(
    reason,
  );
  stopped.close();
});

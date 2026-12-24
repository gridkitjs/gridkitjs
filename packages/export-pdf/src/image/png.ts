import type { ImageColors, ImageData } from "../document/images";
import { deflate, inflate, joinBytes, type Slicer } from "../platform";
import { hasText, type ImageReader } from "./imageReader";
import { checkFilters, paletteOpacity, splitOpacity } from "./pngRows";

/** Where the first chunk starts, after the signature. */
const FIRST_CHUNK = 8;

/** What a color type of the PNG specification's table 11.1 stands for. */
interface ColorType {
  /** Samples to a pixel, the one for its opacity among them. */
  readonly channels: number;
  readonly hasOpacity: boolean;
  readonly bits: readonly number[];
}

const PALETTE = 3;

const COLOR_TYPES: ReadonlyMap<number, ColorType> = new Map([
  [0, { channels: 1, hasOpacity: false, bits: [1, 2, 4, 8, 16] }],
  [2, { channels: 3, hasOpacity: false, bits: [8, 16] }],
  [PALETTE, { channels: 1, hasOpacity: false, bits: [1, 2, 4, 8] }],
  [4, { channels: 2, hasOpacity: true, bits: [8, 16] }],
  [6, { channels: 4, hasOpacity: true, bits: [8, 16] }],
]);

/**
 * The most bytes an image has once inflated: 33 million pixels of 8 bits with
 * opacity. A few kilobytes can claim to be any size.
 */
const MOST_BYTES = 2 ** 27;

interface Header extends ColorType {
  readonly width: number;
  readonly height: number;
  readonly bitsPerSample: number;
  readonly isPalette: boolean;
  /** Bytes to a row, with the number of its filter before its samples. */
  readonly stride: number;
}

/** The parts of a file that are read, apart from its header. */
interface Chunks {
  readonly palette: Uint8Array | undefined;
  readonly transparency: Uint8Array | undefined;
  /** Its data, as it was cut up. */
  readonly parts: readonly Uint8Array[];
}

function readHeader(file: ImageReader): Header {
  if (!hasText(file.slice(FIRST_CHUNK, 8), 4, "IHDR")) {
    throw file.damaged("it does not start with its header");
  }
  const start = FIRST_CHUNK + 8;
  const width = file.uint32(start);
  const height = file.uint32(start + 4);
  const bitsPerSample = file.uint8(start + 8);
  const number = file.uint8(start + 9);
  const type = COLOR_TYPES.get(number);
  if (type?.bits.includes(bitsPerSample) !== true) {
    throw file.damaged(
      `it has colors of type ${String(number)} in ${String(bitsPerSample)} bits`,
    );
  }
  if (width === 0 || height === 0) throw file.damaged("it has no size");
  if (file.uint8(start + 12) !== 0) {
    throw file.unsupported(
      "is an interlaced PNG, which a PDF cannot hold. Save it without interlacing.",
    );
  }
  const stride = 1 + Math.ceil((width * type.channels * bitsPerSample) / 8);
  if (height * Math.max(stride, width) > MOST_BYTES) {
    throw file.unsupported(
      `is too large, with ${String(width)} by ${String(height)} pixels. Make it smaller.`,
    );
  }
  const isPalette = number === PALETTE;
  return { ...type, width, height, bitsPerSample, isPalette, stride };
}

function readChunks(file: ImageReader): Chunks {
  let palette: Uint8Array | undefined;
  let transparency: Uint8Array | undefined;
  const parts: Uint8Array[] = [];
  for (let offset = FIRST_CHUNK; ;) {
    const length = file.uint32(offset);
    // Its type, and after its content a checksum.
    const chunk = file.slice(offset + 4, length + 8);
    const content = chunk.subarray(4, 4 + length);
    if (hasText(chunk, 0, "IEND")) break;
    if (hasText(chunk, 0, "PLTE")) palette ??= content;
    else if (hasText(chunk, 0, "tRNS")) transparency ??= content;
    else if (hasText(chunk, 0, "IDAT")) parts.push(content);
    offset += length + 12;
  }
  return { palette, transparency, parts };
}

function colorsOf(
  file: ImageReader,
  { isPalette, channels, bitsPerSample }: Header,
  palette: Uint8Array | undefined,
): ImageColors {
  if (!isPalette) return { kind: channels > 2 ? "rgb" : "gray" };
  const count = (palette?.length ?? 0) / 3;
  if (
    palette === undefined ||
    !Number.isInteger(count) ||
    count === 0 ||
    count > 2 ** bitsPerSample
  ) {
    throw file.damaged("it has no palette of the right size");
  }
  return { kind: "palette", colors: palette };
}

/** The samples of the color that is transparent, two bytes each in the file. */
function transparentColor(
  file: ImageReader,
  { channels, bitsPerSample }: Header,
  transparency: Uint8Array,
): readonly number[] {
  if (transparency.length < 2 * channels) {
    throw file.damaged("its transparent color is not a whole one");
  }
  return Array.from({ length: channels }, (_, channel) => {
    const high = transparency[2 * channel] ?? 0;
    const low = transparency[2 * channel + 1] ?? 0;
    return ((high << 8) | low) & (2 ** bitsPerSample - 1);
  });
}

/**
 * Inflates the rows, which shows that they are all there, and gives each piece
 * of them to `visit` with its place among them.
 */
async function visitRows(
  file: ImageReader,
  compressed: Uint8Array,
  { stride, height }: Header,
  slicer: Slicer,
  visit: (piece: Uint8Array, offset: number) => void,
): Promise<void> {
  let offset = 0;
  try {
    await inflate(compressed, stride * height, slicer, (piece) => {
      checkFilters(piece, offset, stride);
      visit(piece, offset);
      offset += piece.length;
    });
  } catch (error) {
    // Rejects if the export was stopped, which is not the file's fault.
    await slicer.pause();
    throw file.damaged("its data cannot be read", error);
  }
}

/**
 * Reads a PNG. A PDF holds its data as it is, rows and filters and all, unless
 * each pixel has an opacity of its own, which a PDF keeps in a second image.
 */
export async function readPng(
  file: ImageReader,
  slicer: Slicer,
): Promise<ImageData> {
  const header = readHeader(file);
  const { width, height, bitsPerSample } = header;
  const { palette, transparency, parts } = readChunks(file);
  const image = {
    width,
    height,
    colors: colorsOf(file, header, palette),
    bitsPerSample,
    encoding: "png",
  } as const;
  const length = parts.reduce((total, part) => total + part.length, 0);
  const data = await joinBytes(parts, length, slicer);
  const opacities = header.isPalette ? transparency : undefined;

  if (!header.hasOpacity && opacities === undefined) {
    await visitRows(file, data, header, slicer, () => undefined);
    return {
      ...image,
      data,
      transparentColor:
        transparency && transparentColor(file, header, transparency),
    };
  }

  const rows = new Uint8Array(header.stride * height);
  await visitRows(file, data, header, slicer, (piece, offset) => {
    rows.set(piece, offset);
  });
  if (opacities !== undefined) {
    const opacity = await paletteOpacity(rows, header, opacities, slicer);
    return {
      ...image,
      data,
      opacity: { bitsPerSample: 8, data: await deflate(opacity, slicer) },
    };
  }
  const { colors, opacity } = await splitOpacity(rows, header, slicer);
  return {
    ...image,
    data: await deflate(colors, slicer),
    opacity: { bitsPerSample, data: await deflate(opacity, slicer) },
  };
}

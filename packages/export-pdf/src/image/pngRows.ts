import type { Slicer } from "../platform";

/**
 * How a PNG's rows are laid out once inflated: each starts with the number of
 * the filter its bytes went through (PNG specification, section 9).
 */
export interface RowShape {
  /** In pixels, as `height` is. */
  readonly width: number;
  readonly height: number;
  readonly bitsPerSample: number;
  readonly channels: number;
  /** Bytes to a row, its filter's number included. */
  readonly stride: number;
}

const UNFILTERED = 0;
const LEFT = 1;
const ABOVE = 2;
const AVERAGE = 3;
const PAETH = 4;

/** Rows worked on between two chances to pause. */
const ROWS_PER_PAUSE = 16;

/**
 * Throws if a row in `piece`, which starts `offset` bytes into all the rows,
 * has a filter there is none of.
 */
export function checkFilters(
  piece: Uint8Array,
  offset: number,
  stride: number,
): void {
  const intoRow = offset % stride;
  const first = intoRow === 0 ? 0 : stride - intoRow;
  for (let start = first; start < piece.length; start += stride) {
    const filter = piece[start] ?? UNFILTERED;
    if (filter > PAETH)
      throw new Error(`There is no filter ${String(filter)}.`);
  }
}

/**
 * Splits rows into those of an image without opacity, and those of one that
 * has the opacity alone. Both keep their filters: a filter only ever compares
 * a byte with the same byte of the pixels around it, so what it did is as
 * right in a row that has some of the bytes of each pixel.
 */
export async function splitOpacity(
  rows: Uint8Array,
  { width, height, channels, bitsPerSample }: RowShape,
  slicer: Slicer,
): Promise<{ readonly colors: Uint8Array; readonly opacity: Uint8Array }> {
  const sampleBytes = bitsPerSample / 8;
  const colorBytes = (channels - 1) * sampleBytes;
  const colors = new Uint8Array(height * (1 + width * colorBytes));
  const opacity = new Uint8Array(height * (1 + width * sampleBytes));
  let from = 0;
  let color = 0;
  let alpha = 0;
  for (let row = 0; row < height; row += 1) {
    const filter = rows[from++] ?? UNFILTERED;
    colors[color++] = filter;
    opacity[alpha++] = filter;
    for (let pixel = 0; pixel < width; pixel += 1) {
      for (let left = colorBytes; left > 0; left -= 1) {
        colors[color++] = rows[from++] ?? 0;
      }
      for (let left = sampleBytes; left > 0; left -= 1) {
        opacity[alpha++] = rows[from++] ?? 0;
      }
    }
    if (row % ROWS_PER_PAUSE === 0) await slicer.pause();
  }
  return { colors, opacity };
}

/** What a filter expects a byte to be, from the bytes around it. */
function predict(
  filter: number,
  left: number,
  above: number,
  aboveLeft: number,
): number {
  switch (filter) {
    case LEFT:
      return left;
    case ABOVE:
      return above;
    case AVERAGE:
      return (left + above) >> 1;
    case PAETH: {
      const byLeft = Math.abs(above - aboveLeft);
      const byAbove = Math.abs(left - aboveLeft);
      const byAboveLeft = Math.abs(left + above - 2 * aboveLeft);
      if (byLeft <= byAbove && byLeft <= byAboveLeft) return left;
      return byAbove <= byAboveLeft ? above : aboveLeft;
    }
    default:
      return 0;
  }
}

/** Undoes the filter of a row of pixels that take a byte or less. */
function unfilter(filter: number, row: Uint8Array, above: Uint8Array): void {
  for (let index = 0; index < row.length; index += 1) {
    const expected = predict(
      filter,
      row[index - 1] ?? 0,
      above[index] ?? 0,
      above[index - 1] ?? 0,
    );
    row[index] = (row[index] ?? 0) + expected;
  }
}

/**
 * Rows of 8-bit opacities for an image with a palette, from the opacity of
 * each color in it. Colors after the last of `opacities` are opaque.
 */
export async function paletteOpacity(
  rows: Uint8Array,
  { width, height, bitsPerSample, stride }: RowShape,
  opacities: Uint8Array,
  slicer: Slicer,
): Promise<Uint8Array> {
  const result = new Uint8Array(height * (1 + width));
  const mask = 2 ** bitsPerSample - 1;
  let above = new Uint8Array(stride - 1);
  let to = 0;
  for (let row = 0; row < height; row += 1) {
    const start = row * stride;
    const samples = rows.slice(start + 1, start + stride);
    unfilter(rows[start] ?? UNFILTERED, samples, above);
    above = samples;
    result[to++] = UNFILTERED;
    for (let pixel = 0; pixel < width; pixel += 1) {
      const bit = pixel * bitsPerSample;
      const shift = 8 - bitsPerSample - (bit % 8);
      const color = ((samples[bit >> 3] ?? 0) >> shift) & mask;
      result[to++] = opacities[color] ?? 0xff;
    }
    if (row % ROWS_PER_PAUSE === 0) await slicer.pause();
  }
  return result;
}

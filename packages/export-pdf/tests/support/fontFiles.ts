import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { buildFontFile } from "../../src/font/fontFile";
import {
  readTrueTypeFont,
  type TrueTypeFont,
} from "../../src/font/trueTypeFont";

const resolve = createRequire(import.meta.url).resolve;

const readFontFile = (path: string): Uint8Array =>
  new Uint8Array(readFileSync(resolve(path)));

/** Openly licensed fonts, each in a package with its licence beside it. */
export const NOTO_SANS = readFontFile(
  "@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf",
);
export const NOTO_SANS_BOLD = readFontFile(
  "@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf",
);
/** Has instructions, nested composites and an older `OS/2` table. */
export const DEJAVU_SANS = readFontFile("dejavu-fonts-ttf/ttf/DejaVuSans.ttf");

export const ORIGIN = { option: "fonts.regular", url: "/fonts/Test.ttf" };

export const readFont = (bytes: Uint8Array): TrueTypeFont =>
  readTrueTypeFont(bytes, ORIGIN);

export type FontTables = Map<string, Uint8Array>;

/** Where each table of a sound font file is. */
export function tablePlaces(
  font: Uint8Array,
): Map<string, { readonly offset: number; readonly length: number }> {
  const view = new DataView(font.buffer, font.byteOffset, font.length);
  return new Map(
    Array.from({ length: view.getUint16(4) }, (_, index) => {
      const record = 12 + index * 16;
      const tag = String.fromCharCode(...font.subarray(record, record + 4));
      return [
        tag,
        {
          offset: view.getUint32(record + 8),
          length: view.getUint32(record + 12),
        },
      ];
    }),
  );
}

/** Copies of a sound font file's tables. */
export function tablesOf(font: Uint8Array): FontTables {
  return new Map(
    Array.from(tablePlaces(font), ([tag, { offset, length }]) => [
      tag,
      font.slice(offset, offset + length),
    ]),
  );
}

/** A copy of `font` with its tables changed by `edit`. */
export function editedFont(
  font: Uint8Array,
  edit: (tables: FontTables) => void,
): Uint8Array {
  const tables = tablesOf(font);
  edit(tables);
  return buildFontFile(tables);
}

/** Sets a 16-bit number in one table. */
export function setUint16(
  tables: FontTables,
  tag: string,
  offset: number,
  value: number,
): void {
  const table = tables.get(tag);
  if (table === undefined) throw new Error(`The font has no ${tag} table.`);
  new DataView(table.buffer).setUint16(offset, value);
}

/** Big-endian numbers one after another, each `[value, bytes]`. */
export function packed(
  ...numbers: readonly (readonly [value: number, bytes: 1 | 2 | 4])[]
): Uint8Array {
  return Uint8Array.from(
    numbers.flatMap(([value, bytes]) =>
      Array.from(
        { length: bytes },
        (_, index) => (value >>> ((bytes - 1 - index) * 8)) & 0xff,
      ),
    ),
  );
}

/**
 * A font of the given outlines, 100 units wide each, with the letters from
 * `A` on for glyphs 1 and up.
 */
export function tinyFont(outlines: readonly Uint8Array[]): FontTables {
  const padded = outlines.map((outline) => {
    const bytes = new Uint8Array(Math.ceil(outline.length / 4) * 4);
    bytes.set(outline);
    return bytes;
  });
  const offsets = [0];
  for (const outline of padded) {
    offsets.push((offsets.at(-1) ?? 0) + outline.length);
  }
  const count = outlines.length;
  const glyf = new Uint8Array(offsets.at(-1) ?? 0);
  padded.forEach((outline, glyph) => {
    glyf.set(outline, offsets[glyph]);
  });

  const { head, hhea, maxp } = Object.fromEntries(tablesOf(NOTO_SANS));
  if (!head || !hhea || !maxp) throw new Error("Noto Sans lacks a table.");
  const tables: FontTables = new Map([
    ["head", head],
    ["hhea", hhea],
    ["maxp", maxp],
    ["glyf", glyf],
    ["loca", packed(...offsets.map((offset) => [offset, 4] as const))],
    [
      "hmtx",
      packed(...outlines.flatMap(() => [[100, 2] as const, [0, 2] as const])),
    ],
    [
      "cmap",
      packed(
        ...([
          [0, 2],
          [1, 2],
          [3, 2],
          [10, 2],
          [12, 4],
          [12, 2],
          [0, 2],
          [28, 4],
          [0, 4],
          [1, 4],
          [0x41, 4],
          [0x41 + count - 2, 4],
          [1, 4],
        ] as const),
      ),
    ],
  ]);
  setUint16(tables, "hhea", 34, count);
  setUint16(tables, "maxp", 4, count);
  return tables;
}

/** The outline of a composite glyph made of `parts`. */
export function compositeOf(...parts: readonly number[]): Uint8Array {
  return packed(
    [0xffff, 2],
    [0, 4],
    [0, 4],
    ...parts.flatMap((part, index) => [
      [index === parts.length - 1 ? 0 : 0x20, 2] as const,
      [part, 2] as const,
      [0, 2] as const,
    ]),
  );
}

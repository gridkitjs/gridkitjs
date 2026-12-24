import { winAnsiCode } from "./winAnsi";

/** The metrics' units: a width of 500 is half the font's size. */
const UNITS_PER_EM = 1000;

/** The first code in the width tables; the ones below it draw nothing. */
const FIRST_CODE = 0x20;

/**
 * Advance widths by `WinAnsiEncoding` code from `FIRST_CODE`, sixteen codes
 * to a line, from the metrics Adobe publishes for its Core 14 fonts
 * (`Helvetica.afm`, `Helvetica-Bold.afm`). 0 is a code with no character.
 */
// prettier-ignore
const REGULAR_WIDTHS: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 0,
  556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667,
  278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333,
  400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611,
  667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278,
  722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611,
  556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500,
];

// prettier-ignore
const BOLD_WIDTHS: readonly number[] = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 0,
  556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667,
  278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333,
  400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611,
  722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278,
  722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611,
  556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278,
  611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556,
];

/** `text` in a built-in font's encoding, as far as it has the characters. */
export interface EncodedText {
  /** One character per byte. A missing character is left out. */
  readonly bytes: string;
  /** Each character the font cannot draw, once, in the order met. */
  readonly missing: readonly string[];
}

/**
 * What a font's metrics file says of it, in thousandths of the font's size
 * but for the angle, which is in degrees.
 */
export interface BuiltInMetrics {
  readonly name:
    | "Helvetica"
    | "Helvetica-Bold"
    | "Helvetica-Oblique"
    | "Helvetica-BoldOblique";
  /** The code the first of `widths` belongs to; the rest follow it. */
  readonly firstCode: number;
  readonly widths: readonly number[];
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly italicAngle: number;
  readonly stemWidth: number;
  readonly boundingBox: readonly [number, number, number, number];
}

/** One of the fonts every PDF reader has, which cover Western European Latin. */
export interface BuiltInFont {
  readonly metrics: BuiltInMetrics;
  readonly encode: (text: string) => EncodedText;
  /** The width of already encoded text, for a size of 1. */
  readonly measure: (bytes: string) => number;
}

function encode(text: string): EncodedText {
  let bytes = "";
  const missing = new Set<string>();
  for (const character of text) {
    const code = winAnsiCode(character);
    if (code === undefined) missing.add(character);
    else bytes += String.fromCharCode(code);
  }
  return { bytes, missing: [...missing] };
}

function builtInFont(
  own: Pick<
    BuiltInMetrics,
    "name" | "widths" | "italicAngle" | "stemWidth" | "boundingBox"
  >,
): BuiltInFont {
  const { widths } = own;
  return {
    metrics: {
      ...own,
      firstCode: FIRST_CODE,
      ascent: 718,
      descent: -207,
      capHeight: 718,
    },
    encode,
    measure: (bytes) => {
      let units = 0;
      for (let index = 0; index < bytes.length; index += 1) {
        units += widths[bytes.charCodeAt(index) - FIRST_CODE] ?? 0;
      }
      return units / UNITS_PER_EM;
    },
  };
}

/** The built-in Helvetica family. Its slanted faces are as wide as its upright ones. */
export const HELVETICA = {
  regular: builtInFont({
    name: "Helvetica",
    widths: REGULAR_WIDTHS,
    italicAngle: 0,
    stemWidth: 88,
    boundingBox: [-166, -225, 1000, 931],
  }),
  bold: builtInFont({
    name: "Helvetica-Bold",
    widths: BOLD_WIDTHS,
    italicAngle: 0,
    stemWidth: 140,
    boundingBox: [-170, -228, 1003, 962],
  }),
  italic: builtInFont({
    name: "Helvetica-Oblique",
    widths: REGULAR_WIDTHS,
    italicAngle: -12,
    stemWidth: 88,
    boundingBox: [-170, -225, 1116, 931],
  }),
  boldItalic: builtInFont({
    name: "Helvetica-BoldOblique",
    widths: BOLD_WIDTHS,
    italicAngle: -12,
    stemWidth: 140,
    boundingBox: [-174, -228, 1114, 962],
  }),
} as const;

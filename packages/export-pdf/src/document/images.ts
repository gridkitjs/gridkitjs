import type { PdfFile } from "./file";
import {
  hexString,
  type ObjectId,
  pdfArray,
  pdfDictionary,
  type PdfEntries,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
  type PdfValue,
} from "./objects";

/** What the samples of an image stand for. */
export type ImageColors =
  | { readonly kind: "gray" }
  | { readonly kind: "rgb" }
  /** `isInverted` when a sample of 0 is the most ink. */
  | { readonly kind: "cmyk"; readonly isInverted: boolean }
  /** Samples are places in `colors`, which has three bytes for each. */
  | { readonly kind: "palette"; readonly colors: Uint8Array };

/** How much of each pixel is seen, as an image of gray samples. */
export interface ImageOpacity {
  readonly bitsPerSample: number;
  readonly data: Uint8Array;
}

/**
 * Which way an image is drawn: how far to the right and upward its right side
 * is from its left one, and its top from its bottom, each 1, 0 or -1. They
 * tell how it is turned and mirrored.
 */
export type ImageAxes = readonly [
  rightAcross: number,
  rightUp: number,
  topAcross: number,
  topUp: number,
];

/** An image, its samples compressed as an image file has them. */
export interface ImageData {
  /** In pixels, as it is stored. */
  readonly width: number;
  readonly height: number;
  /** Missing for one that is drawn as it is stored. */
  readonly axes?: ImageAxes | undefined;
  readonly colors: ImageColors;
  readonly bitsPerSample: number;
  /**
   * What `data` is: a whole JPEG file, or a PNG's rows of samples, filtered
   * and in the zlib format. `opacity` is always the second.
   */
  readonly encoding: "jpeg" | "png";
  readonly data: Uint8Array;
  /** The samples of the one color that is not drawn. */
  readonly transparentColor?: readonly number[] | undefined;
  readonly opacity?: ImageOpacity | undefined;
}

/** What tells a reader that rows went through a PNG's filters. */
const PNG_PREDICTOR = 15;

const CHANNELS = { gray: 1, rgb: 3, cmyk: 4, palette: 1 } as const;

function colorSpace(colors: ImageColors): PdfValue {
  switch (colors.kind) {
    case "gray":
      return pdfName("DeviceGray");
    case "rgb":
      return pdfName("DeviceRGB");
    case "cmyk":
      return pdfName("DeviceCMYK");
    case "palette":
      return pdfArray([
        pdfName("Indexed"),
        pdfName("DeviceRGB"),
        pdfNumber(colors.colors.length / 3 - 1),
        hexString(colors.colors),
      ]);
  }
}

/** Adds an image (ISO 32000-1 section 8.9.5), and its opacity as another. */
export async function writeImage(
  file: PdfFile,
  image: ImageData,
): Promise<ObjectId> {
  const { width, height, colors, bitsPerSample, encoding, data } = image;
  const { transparentColor, opacity } = image;
  const mask =
    opacity &&
    (await writeImage(file, {
      ...{ width, height, encoding: "png", colors: { kind: "gray" } },
      ...opacity,
    }));

  const compression: PdfEntries =
    encoding === "jpeg"
      ? { Filter: pdfName("DCTDecode") }
      : {
          Filter: pdfName("FlateDecode"),
          DecodeParms: pdfDictionary({
            Predictor: pdfNumber(PNG_PREDICTOR),
            Colors: pdfNumber(CHANNELS[colors.kind]),
            BitsPerComponent: pdfNumber(bitsPerSample),
            Columns: pdfNumber(width),
          }),
        };
  const isInverted = colors.kind === "cmyk" && colors.isInverted;
  const id = file.allocate();
  await file.addStream(id, data, {
    entries: {
      Type: pdfName("XObject"),
      Subtype: pdfName("Image"),
      Width: pdfNumber(width),
      Height: pdfNumber(height),
      ColorSpace: colorSpace(colors),
      BitsPerComponent: pdfNumber(bitsPerSample),
      Decode: isInverted ? pdfNumbers([1, 0, 1, 0, 1, 0, 1, 0]) : undefined,
      // The least and the most of each sample that is not drawn.
      Mask:
        transparentColor &&
        pdfNumbers(transparentColor.flatMap((sample) => [sample, sample])),
      SMask: mask === undefined ? undefined : pdfReference(mask),
      ...compression,
    },
    compress: false,
  });
  return id;
}

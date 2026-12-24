import type { ImageData } from "../document/images";
import type { ImageOrigin } from "../errors";
import type { Slicer } from "../platform";
import { createImageReader, hasText } from "./imageReader";
import { readJpeg } from "./jpeg";
import { readPng } from "./png";

/** Formats a PDF cannot hold, by the characters they have and where. */
const OTHER_FORMATS: readonly (readonly [
  offset: number,
  characters: string,
  name: string,
])[] = [
  [0, "GIF8", "a GIF"],
  [8, "WEBP", "a WebP"],
  [8, "avi", "an AVIF"],
  [8, "hei", "a HEIC"],
  [0, "BM", "a BMP"],
  [0, "<", "an SVG or a web page"],
];

/** Reads an image file of either kind that a PDF can hold. */
export async function readImageFile(
  bytes: Uint8Array,
  origin: ImageOrigin,
  slicer: Slicer,
): Promise<ImageData> {
  const file = createImageReader(bytes, origin);
  if (hasText(bytes, 0, "\u00ff\u00d8")) return readJpeg(file);
  if (hasText(bytes, 0, "\u0089PNG\r\n\u001a\n")) return readPng(file, slicer);
  const [, , name = "of no kind it knows"] =
    OTHER_FORMATS.find(([offset, characters]) =>
      hasText(bytes, offset, characters),
    ) ?? [];
  throw file.unsupported(
    `is ${name}. A PDF can hold JPEG and PNG images: convert it to one of those.`,
  );
}

import type { PageImage } from "../document/content";
import type { PdfDocument } from "../document/document";
import {
  describePlace,
  imageError,
  type ImageOrigin,
  type TextPlace,
} from "../errors";
import { readImageFile } from "../image/imageFile";
import type { ImageBox, Size } from "../layout/image";
import {
  needsPage,
  type Slicer,
  type StopSignal,
  unlessAborted,
} from "../platform";
import {
  addressOf,
  type PdfFileSource,
  readFileSource,
  sourceKey,
} from "./fileSource";
import {
  type PdfLength,
  readLength,
  type ReadOption,
  readPositive,
  readText,
} from "./optionValues";

/** An image in the place of a cell's text, or in a page's header or footer. */
export interface PdfImage {
  readonly kind: "image";
  /**
   * A JPEG or PNG file: its address, its bytes, or a function that gives
   * them. The file holds an image once for all the places that have the same
   * address, the same object of bytes or the same function.
   */
  readonly source: PdfFileSource;
  /** How high it is at most. It keeps its shape, and none of it is cut. */
  readonly height: PdfLength;
  /** How wide it is at most: as wide as its cell or its part unless given. */
  readonly width?: PdfLength | undefined;
  /**
   * What it shows, for those who have the document read to them, or `""` for
   * an image they miss nothing without. One in a page's header or footer is
   * never read, as neither is a page's number.
   */
  readonly alt: string;
}

/** An image file that an export needs, and what messages call it. */
interface NeededImage {
  readonly source: PdfFileSource;
  readonly origin: ImageOrigin;
}

/** The images of one export, each once, by the number it was given. */
export interface ImageRegistry {
  /** Reads an app's image, which `place` is the first to have. */
  readonly add: (image: PdfImage, place: TextPlace) => ImageBox;
  /** Every image added so far, in order: its place here is its number. */
  readonly images: readonly NeededImage[];
}

const readSize: ReadOption<PdfLength, number> = (length, option) =>
  readPositive(readLength(length, option), option);

export function createImageRegistry(): ImageRegistry {
  const images: NeededImage[] = [];
  const numbers = new Map<unknown, number>();

  const numberOf = (source: PdfFileSource, place: TextPlace) => {
    const key = sourceKey(source);
    const known = numbers.get(key);
    if (known !== undefined) return known;
    const url = addressOf(source);
    const number = images.push({ source, origin: { place, url } }) - 1;
    numbers.set(key, number);
    return number;
  };

  return {
    images,
    add: ({ source, width, height, alt }, place) => {
      const of = (field: string) =>
        `the ${field} of the image in ${describePlace(place)}`;
      // An address the data lacks may be missing whatever its type says.
      if (((source as PdfFileSource | null | undefined) ?? "") === "") {
        throw imageError(
          "image-load",
          { place },
          "has no source. Return undefined where there is no image.",
        );
      }
      return {
        image: numberOf(source, place),
        width: width === undefined ? undefined : readSize(width, of("width")),
        height: readSize(height, of("height")),
        alt: readText(alt, of("alt")),
      };
    },
  };
}

/** An image that is in the document, with its size in pixels. */
export interface DrawableImage extends Size {
  readonly image: PageImage;
}

/** Puts an export's images in its document as its pages need them. */
export interface ImageLoader {
  /** Resolves once a page can draw the images of these numbers. */
  readonly load: (numbers: Iterable<number>) => Promise<void>;
  /** An image that was loaded. */
  readonly get: (number: number) => DrawableImage;
}

export interface ImageLoaderInput {
  readonly images: readonly NeededImage[];
  /** The numbers of those to load, each once, as the pages come to them. */
  readonly order: readonly number[];
  readonly document: PdfDocument;
  readonly slicer: Slicer;
  readonly signal: StopSignal;
}

/** The most files that are loading, or loaded and not in the document yet. */
const MOST_LOADS = 6;

async function loadBytes(
  { source, origin }: NeededImage,
  signal: StopSignal,
): Promise<Uint8Array> {
  try {
    return await readFileSource(source, signal);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const advice =
      origin.url !== undefined && needsPage(origin.url)
        ? " On a server, pass the image's bytes or a function that reads them."
        : "";
    throw imageError(
      "image-load",
      origin,
      `could not be loaded: ${reason.replace(/\.$/, "")}.${advice}`,
      error,
    );
  }
}

/**
 * Loads images in their order, a few ahead of the page that is drawn, and puts
 * them in the document in that order too, so that the file is the same however
 * long each takes.
 */
export function createImageLoader({
  images,
  order,
  document,
  slicer,
  signal,
}: ImageLoaderInput): ImageLoader {
  const loads: Promise<Uint8Array>[] = [];
  const drawable = new Map<number, DrawableImage>();

  const loadAhead = () => {
    const first = drawable.size + loads.length;
    for (const number of order.slice(first, drawable.size + MOST_LOADS)) {
      const needed = images[number];
      if (needed === undefined) continue;
      const load = loadBytes(needed, signal);
      // It rejects the export when its turn comes, and not before.
      load.catch(() => undefined);
      loads.push(load);
    }
  };

  const loadNext = async () => {
    loadAhead();
    const number = order[drawable.size] ?? NaN;
    const needed = images[number];
    const load = loads.shift();
    if (needed === undefined || load === undefined) {
      throw new Error("A page has an image that was never added.");
    }
    const bytes = await unlessAborted(load, signal);
    const data = await readImageFile(bytes, needed.origin, slicer);
    const { width, height } = data;
    const image = await document.addImage(data);
    drawable.set(number, { width, height, image });
  };

  return {
    load: async (numbers) => {
      for (const number of numbers) {
        while (!drawable.has(number)) await loadNext();
      }
    },
    get: (number) => {
      const image = drawable.get(number);
      if (image === undefined) throw new Error("An image is not loaded yet.");
      return image;
    },
  };
}

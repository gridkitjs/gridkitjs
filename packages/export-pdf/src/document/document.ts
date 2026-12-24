import { encodeUtf8, type Slicer } from "../platform";
import type { FinishedContent, PageFont, PageImage } from "./content";
import { createPdfFile } from "./file";
import {
  type BuiltInFontData,
  type EmbeddedFontData,
  writeBuiltInFont,
  writeEmbeddedFont,
} from "./fonts";
import { type ImageData, writeImage } from "./images";
import {
  type DocumentInformation,
  informationDictionary,
  xmpPacket,
} from "./information";
import { writeLink } from "./links";
import {
  type ObjectId,
  pdfArray,
  pdfBoolean,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
  type PdfValue,
  textString,
} from "./objects";

export interface Page {
  /** In points. */
  readonly width: number;
  readonly height: number;
  readonly content: FinishedContent;
}

/** A PDF document, written page by page. */
export interface PdfDocument {
  readonly addBuiltInFont: (font: BuiltInFontData) => PageFont;
  /**
   * `describe` is called once, when the document is finished: only then is it
   * known which characters the pages used.
   */
  readonly addEmbeddedFont: (describe: () => EmbeddedFontData) => PageFont;
  /** Writes an image, once for all the pages that draw it. */
  readonly addImage: (image: ImageData) => Promise<PageImage>;
  readonly addPage: (page: Page) => Promise<void>;
  /** The file's bytes. The document needs a page by then. */
  readonly finish: () => Promise<Uint8Array>;
}

/** A page's resources of one type, by the names its content has for them. */
function resourcesOf(used: ReadonlySet<PageFont | PageImage>): PdfValue {
  return pdfDictionary(
    Object.fromEntries(
      Array.from(used, ({ id, resourceName }) => [
        resourceName,
        pdfReference(id),
      ]),
    ),
  );
}

export function createPdfDocument({
  information,
  slicer,
}: {
  readonly information: DocumentInformation;
  readonly slicer: Slicer;
}): PdfDocument {
  const file = createPdfFile(slicer);
  const pageTree = file.allocate();
  const pages: ObjectId[] = [];
  let fontCount = 0;
  let imageCount = 0;
  const embeddedFonts: {
    readonly id: ObjectId;
    readonly describe: () => EmbeddedFontData;
  }[] = [];

  const pageFont = (id: ObjectId): PageFont => {
    fontCount += 1;
    return { id, resourceName: `F${String(fontCount)}` };
  };

  return {
    addBuiltInFont: (font) => pageFont(writeBuiltInFont(file, font)),

    addEmbeddedFont: (describe) => {
      const id = file.allocate();
      embeddedFonts.push({ id, describe });
      return pageFont(id);
    },

    addImage: async (image) => {
      imageCount += 1;
      const resourceName = `I${String(imageCount)}`;
      return { id: await writeImage(file, image), resourceName };
    },

    addPage: async ({ width, height, content }) => {
      const id = file.allocate();
      const contents = file.allocate();
      pages.push(id);
      const links = content.links.map((link) => writeLink(file, link));
      file.add(
        id,
        pdfDictionary({
          Type: pdfName("Page"),
          Parent: pdfReference(pageTree),
          MediaBox: pdfNumbers([0, 0, width, height]),
          Resources: pdfDictionary({
            Font: resourcesOf(content.fonts),
            XObject:
              content.images.size > 0 ? resourcesOf(content.images) : undefined,
          }),
          Contents: pdfReference(contents),
          Annots:
            links.length > 0 ? pdfArray(links.map(pdfReference)) : undefined,
        }),
      );
      await file.addStream(contents, content.data);
      await file.flush();
    },

    finish: async () => {
      if (pages.length === 0) throw new Error("A PDF needs at least one page.");
      for (const { id, describe } of embeddedFonts) {
        await writeEmbeddedFont(file, id, describe());
      }
      file.add(
        pageTree,
        pdfDictionary({
          Type: pdfName("Pages"),
          Count: pdfNumber(pages.length),
          Kids: pdfArray(pages.map(pdfReference)),
        }),
      );

      const metadata = file.allocate();
      await file.addStream(metadata, encodeUtf8(xmpPacket(information)), {
        entries: { Type: pdfName("Metadata"), Subtype: pdfName("XML") },
        compress: false,
      });

      const informationId = file.allocate();
      file.add(informationId, informationDictionary(information));

      const catalog = file.allocate();
      file.add(
        catalog,
        pdfDictionary({
          Type: pdfName("Catalog"),
          Pages: pdfReference(pageTree),
          Lang: textString(information.language),
          Metadata: pdfReference(metadata),
          ViewerPreferences: pdfDictionary({
            DisplayDocTitle: pdfBoolean(true),
          }),
        }),
      );
      return file.finish({ catalog, information: informationId });
    },
  };
}

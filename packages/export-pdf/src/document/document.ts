import { encodeUtf8, type Slicer } from "../platform";
import {
  createPageContent,
  type FinishedContent,
  type PageContent,
  type PageFont,
  type PageImage,
  type PageLink,
} from "./content";
import { createPdfFile } from "./file";
import {
  type BuiltInFontData,
  type EmbeddedFontData,
  writeBuiltInFont,
  writeEmbeddedFont,
} from "./fonts";
import { type ImageAxes, type ImageData, writeImage } from "./images";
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
import { createStructure, NO_STRUCTURE, type StructureTree } from "./structure";

export interface Page {
  /** In points. */
  readonly width: number;
  readonly height: number;
  readonly content: FinishedContent;
}

/** A PDF document, written page by page. */
export interface PdfDocument {
  /**
   * What the document says it is made of. In one that is not tagged it can be
   * added to all the same, and nothing of it is written.
   */
  readonly structure: StructureTree;
  readonly addBuiltInFont: (font: BuiltInFontData) => PageFont;
  /**
   * `describe` is called once, when the document is finished: only then is it
   * known which characters the pages used.
   */
  readonly addEmbeddedFont: (describe: () => EmbeddedFontData) => PageFont;
  /** Writes an image, once for all the pages that draw it. */
  readonly addImage: (image: ImageData) => Promise<PageImage>;
  /** What to draw the next page on, for `addPage`. */
  readonly startPage: () => PageContent;
  readonly addPage: (page: Page) => Promise<void>;
  /** The file's bytes. The document needs a page by then. */
  readonly finish: () => Promise<Uint8Array>;
}

const UPRIGHT: ImageAxes = [1, 0, 0, 1];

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

export interface PdfDocumentInput {
  readonly information: DocumentInformation;
  readonly slicer: Slicer;
  /**
   * Whether the file has the document's structure, which programs that read
   * it aloud go by.
   */
  readonly isTagged: boolean;
}

export function createPdfDocument({
  information,
  slicer,
  isTagged,
}: PdfDocumentInput): PdfDocument {
  const file = createPdfFile(slicer);
  const structure = isTagged ? createStructure(file) : undefined;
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

  /** Writes a page's link, and returns its annotation. */
  const addLink = (page: ObjectId, link: PageLink): ObjectId => {
    const id = file.allocate();
    const key =
      link.element && structure?.addAnnotation(page, link.element, id);
    writeLink(file, id, link, key);
    return id;
  };

  return {
    structure: structure?.tree ?? NO_STRUCTURE,

    addBuiltInFont: (font) => pageFont(writeBuiltInFont(file, font)),

    addEmbeddedFont: (describe) => {
      const id = file.allocate();
      embeddedFonts.push({ id, describe });
      return pageFont(id);
    },

    addImage: async (image) => {
      imageCount += 1;
      const resourceName = `I${String(imageCount)}`;
      const { width, height, axes = UPRIGHT } = image;
      const isTurned = axes[0] === 0;
      return {
        id: await writeImage(file, image),
        resourceName,
        width: isTurned ? height : width,
        height: isTurned ? width : height,
        axes,
      };
    },

    startPage: () => createPageContent(isTagged),

    addPage: async ({ width, height, content }) => {
      const id = file.allocate();
      const contents = file.allocate();
      pages.push(id);
      const structureKey = structure?.addMarks(id, content.marks);
      const links = content.links.map((link) => addLink(id, link));
      structure?.flush();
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
          StructParents: structureKey,
          // Links are gone through in the order they are read.
          Tabs: structure && pdfName("S"),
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
          MarkInfo: structure && pdfDictionary({ Marked: pdfBoolean(true) }),
          StructTreeRoot: structure && pdfReference(structure.finish()),
          ViewerPreferences: pdfDictionary({
            DisplayDocTitle: pdfBoolean(true),
          }),
        }),
      );
      return file.finish({ catalog, information: informationId });
    },
  };
}

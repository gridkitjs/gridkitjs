import { encodeUtf8, type Slicer } from "../platform";
import type { FinishedContent, PageFont } from "./content";
import { createPdfFile } from "./file";
import { type BuiltInFontData, writeBuiltInFont } from "./fonts";
import {
  type DocumentInformation,
  informationDictionary,
  xmpPacket,
} from "./information";
import {
  type ObjectId,
  pdfArray,
  pdfBoolean,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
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
  readonly addPage: (page: Page) => Promise<void>;
  /** The file's bytes. The document needs a page by then. */
  readonly finish: () => Promise<Uint8Array>;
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

  return {
    addBuiltInFont: (font) => {
      fontCount += 1;
      return {
        id: writeBuiltInFont(file, font),
        resourceName: `F${String(fontCount)}`,
      };
    },

    addPage: async ({ width, height, content }) => {
      const id = file.allocate();
      const contents = file.allocate();
      pages.push(id);
      const fonts = Object.fromEntries(
        Array.from(content.fonts, (font) => [
          font.resourceName,
          pdfReference(font.id),
        ]),
      );
      file.add(
        id,
        pdfDictionary({
          Type: pdfName("Page"),
          Parent: pdfReference(pageTree),
          MediaBox: pdfNumbers([0, 0, width, height]),
          Resources: pdfDictionary({ Font: pdfDictionary(fonts) }),
          Contents: pdfReference(contents),
        }),
      );
      await file.addStream(contents, content.data);
      await file.flush();
    },

    finish: async () => {
      if (pages.length === 0) throw new Error("A PDF needs at least one page.");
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

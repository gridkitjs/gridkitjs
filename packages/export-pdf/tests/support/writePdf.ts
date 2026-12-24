import {
  createPdfDocument,
  type PdfDocument,
} from "../../src/document/document";
import type { DocumentInformation } from "../../src/document/information";
import { createSlicer, createStopper } from "../../src/platform";

export const INFORMATION: DocumentInformation = {
  title: "Нарачки (март) – 2026",
  author: "Ана Čović",
  subject: "Orders & returns",
  keywords: ["orders", "март"],
  language: "mk",
  creationDate: new Date("2026-03-04T05:06:07Z"),
};

/** The file `draw` puts pages in. */
export async function writePdf(
  draw: (document: PdfDocument) => Promise<void>,
  information = INFORMATION,
): Promise<Uint8Array> {
  const slicer = createSlicer(createStopper().signal);
  try {
    const document = createPdfDocument({
      information,
      slicer,
      isTagged: false,
    });
    await draw(document);
    return await document.finish();
  } finally {
    slicer.close();
  }
}

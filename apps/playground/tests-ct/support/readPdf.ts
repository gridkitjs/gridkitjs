import { getDocument, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";

/** The texts of each page of a PDF, in the order they are drawn. */
export async function readPdfPages(bytes: Uint8Array): Promise<string[][]> {
  const loading = getDocument({
    // pdf.js refuses a Node Buffer.
    data: new Uint8Array(bytes),
    stopAtErrors: true,
    verbosity: VerbosityLevel.ERRORS,
  });
  try {
    const document = await loading.promise;
    const pages: string[][] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent({
        disableNormalization: true,
      });
      pages.push(
        items.flatMap((item) =>
          "str" in item && item.str !== "" ? [item.str] : [],
        ),
      );
    }
    return pages;
  } finally {
    await loading.destroy();
  }
}

import { describe, expect, test } from "vitest";

import { createPageContent } from "../src/document/content";
import { createPdfFile } from "../src/document/file";
import {
  byteString,
  pdfArray,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
} from "../src/document/objects";
import { type BuiltInFont, HELVETICA } from "../src/font/builtInFonts";
import { createSlicer, createStopper } from "../src/platform";
import { readPdf } from "./support/readPdf";

/** Every character the encoding has a code for. */
const CHARACTERS = Array.from({ length: 0x10000 }, (_, code) =>
  String.fromCharCode(code),
).filter((character) => HELVETICA.regular.encode(character).bytes !== "");

/**
 * The two codes that ISO 32000-1 annex D.2 gives a second character to: they
 * draw and read back as a space and a hyphen.
 */
const READ_AS: Readonly<Record<string, string>> = {
  "\u00a0": " ",
  "\u00ad": "-",
};

/** Large, so that the widths a reader reports lose nothing to rounding. */
const FONT_SIZE = 1000;

/**
 * A page with each character on a line of its own, between two letters: a
 * reader may leave out white space at either end of a text. The file leaves
 * the font's widths out, which PDF allows for a built-in font, so a reader
 * takes them from its own copy of the metrics.
 */
async function writeWithoutWidths(font: BuiltInFont): Promise<Uint8Array> {
  const slicer = createSlicer(createStopper().signal);
  const file = createPdfFile(slicer);
  const [catalog, pages, page, fontId, contents] = [
    file.allocate(),
    file.allocate(),
    file.allocate(),
    file.allocate(),
    file.allocate(),
  ];

  const content = createPageContent();
  const lineHeight = 2 * FONT_SIZE;
  const height = (CHARACTERS.length + 1) * lineHeight;
  CHARACTERS.forEach((character, line) => {
    content.showText({
      font: { id: fontId, resourceName: "F1" },
      size: FONT_SIZE,
      color: [0, 0, 0],
      x: 0,
      y: height - (line + 1) * lineHeight,
      text: byteString(font.encode(`H${character}H`).bytes),
    });
  });

  file.add(
    catalog,
    pdfDictionary({ Type: pdfName("Catalog"), Pages: pdfReference(pages) }),
  );
  file.add(
    pages,
    pdfDictionary({
      Type: pdfName("Pages"),
      Count: pdfNumber(1),
      Kids: pdfArray([pdfReference(page)]),
    }),
  );
  file.add(
    page,
    pdfDictionary({
      Type: pdfName("Page"),
      Parent: pdfReference(pages),
      MediaBox: pdfNumbers([0, 0, 5000, height]),
      Resources: pdfDictionary({
        Font: pdfDictionary({ F1: pdfReference(fontId) }),
      }),
      Contents: pdfReference(contents),
    }),
  );
  file.add(
    fontId,
    pdfDictionary({
      Type: pdfName("Font"),
      Subtype: pdfName("Type1"),
      BaseFont: pdfName(font.metrics.name),
      Encoding: pdfName("WinAnsiEncoding"),
    }),
  );
  await file.addStream(contents, content.finish().data);
  const information = file.allocate();
  file.add(information, pdfDictionary({}));
  const bytes = await file.finish({ catalog, information });
  slicer.close();
  return bytes;
}

describe.each(Object.entries(HELVETICA))("%s", (_, font) => {
  test("a reader's own metrics have every character as wide", async () => {
    const { pages } = await readPdf(await writeWithoutWidths(font));
    const read = pages.flatMap(({ texts }) => texts);

    expect(CHARACTERS).toHaveLength(218);
    expect(read.map(({ text, width }) => [text, Math.round(width)])).toEqual(
      CHARACTERS.map((character) => {
        const { bytes } = font.encode(`H${character}H`);
        return [
          `H${READ_AS[character] ?? character}H`,
          Math.round(font.measure(bytes) * FONT_SIZE),
        ];
      }),
    );
  });
});

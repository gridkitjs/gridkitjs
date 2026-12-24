import { describe, expect, test } from "vitest";

import { createPageContent, type RgbColor } from "../src/document/content";
import { createPdfDocument, type PdfDocument } from "../src/document/document";
import type { DocumentInformation } from "../src/document/information";
import { byteString } from "../src/document/objects";
import { HELVETICA } from "../src/font/builtInFonts";
import { createSlicer } from "../src/platform";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";

const INFORMATION: DocumentInformation = {
  title: "Нарачки (март) – 2026",
  author: "Ана Čović",
  subject: "Orders & returns",
  keywords: ["orders", "март"],
  language: "mk",
  creationDate: new Date("2026-03-04T05:06:07Z"),
};

const BLACK: RgbColor = [0, 0, 0];
const BLUE: RgbColor = [0, 0, 1];
const PALE: RgbColor = [238 / 255, 241 / 255, 245 / 255];

async function write(
  draw: (document: PdfDocument) => Promise<void>,
  information = INFORMATION,
): Promise<Uint8Array> {
  const slicer = createSlicer();
  try {
    const document = createPdfDocument({ information, slicer });
    await draw(document);
    return await document.finish();
  } finally {
    slicer.close();
  }
}

/** An A4 page and an A5 landscape one, with both weights and some shapes. */
async function drawTwoPages(document: PdfDocument): Promise<void> {
  const regular = document.addBuiltInFont(HELVETICA.regular.metrics);
  const bold = document.addBuiltInFont(HELVETICA.bold.metrics);
  const encoded = (text: string) =>
    byteString(HELVETICA.regular.encode(text).bytes);

  const first = createPageContent();
  first.fillRectangle({ x: 36, y: 700, width: 200, height: 20 }, PALE);
  first.strokeLine({
    from: [36, 650],
    to: [236, 650],
    width: 4,
    color: BLUE,
  });
  first.clip({ x: 300, y: 600, width: 50, height: 50 }, () => {
    first.fillRectangle({ x: 280, y: 580, width: 200, height: 40 }, BLUE);
  });
  const line = { size: 12, color: BLACK };
  first.showText({
    ...line,
    font: bold,
    x: 40.25,
    y: 706,
    text: encoded("Customer (all) \\ total"),
  });
  first.showText({
    ...line,
    font: regular,
    x: 40.25,
    y: 680.5,
    text: encoded("Zürich: 1.234,50 € – “ok”"),
  });
  await document.addPage({
    width: 595.28,
    height: 841.89,
    content: first.finish(),
  });

  const second = createPageContent();
  second.showText({
    ...line,
    font: regular,
    x: 36,
    y: 36,
    text: encoded("Second page"),
  });
  await document.addPage({
    width: 595.28,
    height: 419.53,
    content: second.finish(),
  });
}

describe("a two-page document", () => {
  test("is sound to qpdf, with no errors and no warnings", async () => {
    const { exitCode, output } = await checkSyntax(await write(drawTwoPages));

    expect(output).toContain("No syntax or stream encoding errors found");
    expect(output).not.toContain("WARNING");
    expect(exitCode).toBe(0);
  });

  test("has its page sizes, texts and positions in pdf.js", async () => {
    const { pages } = await readPdf(await write(drawTwoPages));

    expect(pages.map(({ width, height }) => [width, height])).toEqual([
      [595.28, 841.89],
      [595.28, 419.53],
    ]);
    expect(
      pages.map(({ texts }) =>
        texts
          .filter(({ text }) => text.trim() !== "")
          .map(({ text, x, y, fontSize }) => ({ text, x, y, fontSize })),
      ),
    ).toEqual([
      [
        { text: "Customer (all) \\ total", x: 40.25, y: 706, fontSize: 12 },
        { text: "Zürich: 1.234,50 € – “ok”", x: 40.25, y: 680.5, fontSize: 12 },
      ],
      [{ text: "Second page", x: 36, y: 36, fontSize: 12 }],
    ]);
  });

  test("spaces its texts as they were measured", async () => {
    const [page] = (await readPdf(await write(drawTwoPages))).pages;
    const width = (font: keyof typeof HELVETICA, text: string) =>
      HELVETICA[font].measure(HELVETICA[font].encode(text).bytes) * 12;

    const [heading, amount] = page?.texts ?? [];
    expect(heading?.width).toBeCloseTo(
      width("bold", "Customer (all) \\ total"),
      5,
    );
    expect(amount?.width).toBeCloseTo(
      width("regular", "Zürich: 1.234,50 € – “ok”"),
      5,
    );
  });

  test("has its texts, fills, lines and clipping in PDFium", async () => {
    const [first, second] = await renderPdf(await write(drawTwoPages));

    expect(first?.text).toContain("Customer (all) \\ total");
    expect(first?.text).toContain("Zürich: 1.234,50 € – “ok”");
    expect(second?.text).toContain("Second page");

    const white = [255, 255, 255];
    const blue = [0, 0, 255];
    expect(first?.colorAt(230, 710)).toEqual([238, 241, 245]);
    expect(first?.colorAt(100, 650)).toEqual(blue);
    expect(first?.colorAt(100, 640)).toEqual(white);
    // Inside the clipped fill, then right of the clip, then above the fill.
    expect(first?.colorAt(325, 610)).toEqual(blue);
    expect(first?.colorAt(400, 610)).toEqual(white);
    expect(first?.colorAt(325, 640)).toEqual(white);
  });

  test("says what it is, in the dictionary and in XMP", async () => {
    const read = await readPdf(await write(drawTwoPages));

    expect(read.information).toMatchObject({
      PDFFormatVersion: "1.7",
      Language: "mk",
      Title: "Нарачки (март) – 2026",
      Author: "Ана Čović",
      Subject: "Orders & returns",
      Keywords: "orders, март",
      Producer: "GridKit",
      CreationDate: "D:20260304050607Z",
      ModDate: "D:20260304050607Z",
    });
    expect(read.xmp("dc:title")).toBe("Нарачки (март) – 2026");
    expect(read.xmp("dc:creator")).toEqual(["Ана Čović"]);
    expect(read.xmp("dc:description")).toBe("Orders & returns");
    expect(read.xmp("dc:subject")).toEqual(["orders", "март"]);
    expect(read.xmp("xmp:createdate")).toBe("2026-03-04T05:06:07Z");
    expect(read.viewerPreferences).toEqual({ DisplayDocTitle: true });
  });

  test("is the same bytes for the same input", async () => {
    const once = await write(drawTwoPages);
    const again = await write(drawTwoPages);
    const retitled = await write(drawTwoPages, {
      ...INFORMATION,
      title: "Нарачки (март) – 2027",
    });

    expect(Buffer.from(again).equals(once)).toBe(true);
    expect(Buffer.from(retitled).equals(once)).toBe(false);
  });
});

test("qpdf notices objects that are not where the file says", async () => {
  const bytes = await write(drawTwoPages);
  const moved = Buffer.concat([
    bytes.subarray(0, 15),
    Buffer.from("not an object\n"),
    bytes.subarray(15),
  ]);

  const { exitCode, output } = await checkSyntax(moved);
  expect(exitCode).not.toBe(0);
  expect(output).toContain("expected n n obj");
});

test("a document of many pages fills several object streams", async () => {
  const pageCount = 450;
  const bytes = await write(async (document) => {
    const font = document.addBuiltInFont(HELVETICA.regular.metrics);
    for (let page = 1; page <= pageCount; page += 1) {
      const content = createPageContent();
      content.showText({
        font,
        size: 10,
        color: BLACK,
        x: 36,
        y: 36,
        text: byteString(`Page ${String(page)}`),
      });
      await document.addPage({
        width: 200,
        height: 100,
        content: content.finish(),
      });
    }
  });

  const { exitCode } = await checkSyntax(bytes);
  expect(exitCode).toBe(0);
  const { pages } = await readPdf(bytes);
  expect(pages.map(({ texts }) => texts[0]?.text)).toEqual(
    Array.from({ length: pageCount }, (_, i) => `Page ${String(i + 1)}`),
  );
});

test("a document with no page is refused", async () => {
  await expect(write(() => Promise.resolve())).rejects.toThrow("one page");
});

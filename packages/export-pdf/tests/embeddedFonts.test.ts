import { describe, expect, test } from "vitest";

import { createPageContent } from "../src/document/content";
import type { PdfDocument } from "../src/document/document";
import { hexString } from "../src/document/objects";
import type { TrueTypeFont } from "../src/font/trueTypeFont";
import { createFontFace } from "../src/text/fontFace";
import {
  DEJAVU_SANS,
  NOTO_SANS,
  NOTO_SANS_BOLD,
  readFont,
} from "./support/fontFiles";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";
import { writePdf } from "./support/writePdf";

const LINE_HEIGHT = 30;
const PAGE = { width: 500, height: 500 };

/** Shows each of `lines`, already in the font's codes, on a line of its own. */
async function addLines(
  document: PdfDocument,
  addFont: Parameters<PdfDocument["addEmbeddedFont"]>[0],
  lines: readonly (readonly number[])[],
): Promise<void> {
  const font = document.addEmbeddedFont(addFont);
  const content = createPageContent();
  lines.forEach((codes, line) => {
    content.showText({
      font,
      size: 20,
      color: [0, 0, 0],
      x: 20,
      y: PAGE.height - (line + 1) * LINE_HEIGHT,
      text: hexString(codes),
    });
  });
  await document.addPage({ ...PAGE, content: content.finish() });
}

/** A file with a page for each font, of the same lines. */
function writeLines(
  fonts: readonly TrueTypeFont[],
  lines: readonly string[],
): Promise<Uint8Array> {
  return writePdf(async (document) => {
    for (const font of fonts) {
      const face = createFontFace(font);
      await addLines(document, face.used, lines.map(face.encode));
    }
  });
}

describe("text in an embedded font", () => {
  test.each([
    [
      "Noto Sans",
      NOTO_SANS,
      [
        "Ќерка ѝ купи ѓеврек, а Љупчо џем.",
        "Đurđica Čović šalje žuti ključ",
        "Ταΐζω τη γάτα, είπε ο Ωρίων",
        "Zażółć gęślą jaźń – ŐŰ ğış ₺ ₽ €",
        "Beyond \u{1df00}\u{1df1e}\u{10780}",
        "Marks: a\u0301 и\u0306",
      ],
    ],
    ["DejaVu Sans", DEJAVU_SANS, ["Ќе бидеме 𝔸𝟘𝟙 𝕫", "Čokolada ΐ ệ ǻ"]],
  ])("%s: reads back exactly", async (_, file, lines) => {
    const bytes = await writeLines([readFont(file)], lines);

    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    const { pages } = await readPdf(bytes);
    expect(pages[0]?.texts.map(({ text }) => text)).toEqual(lines);
    const [page] = await renderPdf(bytes);
    expect(page?.text.split(/\r?\n/)).toEqual(lines);
  });

  test("two characters that share a glyph stay themselves", async () => {
    const font = readFont(NOTO_SANS);
    // As in Calibri, whose hyphen draws U+2010 too.
    const sharing: TrueTypeFont = {
      ...font,
      glyphOf: (codePoint) =>
        font.glyphOf(codePoint === 0x2010 ? 0x2d : codePoint),
    };

    const { pages } = await readPdf(
      await writeLines([sharing], ["a-b\u2010c"]),
    );

    expect(pages[0]?.texts[0]?.text).toBe("a-b\u2010c");
  });

  test("a character the font lacks still copies out", async () => {
    const { pages } = await readPdf(
      await writeLines([readFont(NOTO_SANS)], ["ok \u{1f600} 漢 ok"]),
    );

    expect(pages[0]?.texts[0]?.text).toBe("ok \u{1f600} 漢 ok");
  });

  test("a file holds hundreds of characters", async () => {
    const letters = Array.from({ length: 256 }, (_, index) =>
      String.fromCharCode(0x400 + index),
    );
    const lines = Array.from({ length: 16 }, (_, line) =>
      letters.slice(line * 16, (line + 1) * 16).join(""),
    );

    const [page] = await renderPdf(
      await writeLines([readFont(DEJAVU_SANS)], lines),
    );

    expect(page?.text.split(/\r?\n/)).toEqual(lines);
  });
});

describe("imitated faces", () => {
  test("read back where they were drawn", async () => {
    const face = createFontFace(readFont(NOTO_SANS));
    const places = [
      { x: 20, y: 160, imitate: { bold: true, italic: false } },
      { x: 30, y: 130, imitate: { bold: false, italic: true } },
      { x: 40.5, y: 100, imitate: { bold: true, italic: true } },
      { x: 20, y: 70, imitate: undefined },
    ];
    const bytes = await writePdf(async (document) => {
      const font = document.addEmbeddedFont(face.used);
      const content = createPageContent();
      for (const place of places) {
        content.showText({
          ...place,
          font,
          size: 20,
          color: [0, 0, 0],
          text: hexString(face.encode("Вкупно")),
        });
      }
      await document.addPage({ ...PAGE, content: content.finish() });
    });

    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    const { pages } = await readPdf(bytes);
    expect(pages[0]?.texts).toMatchObject(
      places.map(({ x, y }) => ({ text: "Вкупно", x, y, fontSize: 20 })),
    );
  });
});

describe("a subset", () => {
  // Accented letters are made of parts, some of which have parts themselves.
  const LINES = [
    "ЃЌЙйѓќ Љубов",
    "Čćđšž Őű ấệǻ",
    "Ωμέγα ΐΰ",
    "½ ¾ © ® % @ & ﬁ",
    "\u{1f600}",
  ];

  test.each([
    ["Noto Sans", NOTO_SANS],
    ["DejaVu Sans", DEJAVU_SANS],
  ])("%s: is drawn as the whole font is", async (_, file) => {
    const font = readFont(file);
    const glyphs = LINES.map((line) =>
      Array.from(line, (character) =>
        font.glyphOf(character.codePointAt(0) ?? 0),
      ),
    );
    const glyphCount = 1 + Math.max(...glyphs.flat());
    // The whole file as it is, with the font's own glyph numbers as codes.
    const whole = await writePdf((document) =>
      addLines(
        document,
        () => ({
          ...font.metrics,
          characters: new Array<string>(glyphCount).fill("?"),
          widths: Array.from({ length: glyphCount }, (_unused, index) =>
            font.advanceOf(index + 1),
          ),
          file,
        }),
        glyphs.map((line) =>
          line.flatMap((glyph) => [glyph >> 8, glyph & 0xff]),
        ),
      ),
    );

    const [expected] = await renderPdf(whole);
    const [drawn] = await renderPdf(await writeLines([font], LINES));

    const pixelsOf = (page = expected) => Buffer.from(page?.pixels ?? []);
    expect(pixelsOf().includes(0)).toBe(true);
    // `toEqual` takes seconds to compare as many numbers.
    expect(pixelsOf(drawn).equals(pixelsOf())).toBe(true);
  });

  test("a Cyrillic page in two weights takes at most 40 KB", async () => {
    const bytes = await writeLines(
      [readFont(NOTO_SANS), readFont(NOTO_SANS_BOLD)],
      [
        "АБВГДЃЕЖЗЅИЈКЛЉМНЊОПРСТЌУФХЦЧЏШ",
        "абвгдѓежзѕијклљмнњопрстќуфхцчџш",
        "0123456789 .,:;-–()/%€",
      ],
    );

    expect(bytes.length).toBeLessThan(40 * 1024);
  });

  test("the same text gives the same bytes", async () => {
    const write = () => writeLines([readFont(NOTO_SANS)], LINES);

    expect(await write()).toEqual(await write());
  });
});

import { describe, expect, test } from "vitest";

import { createPageContent, type PageFont } from "../src/document/content";
import type { PdfDocument } from "../src/document/document";
import { byteString, codeString, type PdfValue } from "../src/document/objects";
import { createWarnings } from "../src/errors";
import { HELVETICA } from "../src/font/builtInFonts";
import { createBuiltInFace } from "../src/text/builtInFace";
import { SOFT_HYPHEN } from "../src/text/cleanText";
import type { DrawnCharacter } from "../src/text/drawnCharacter";
import { createFontFace } from "../src/text/fontFace";
import { createTextIssues, type TextPolicy } from "../src/text/textIssues";
import { createTextMeasurer } from "../src/text/textMeasurer";
import { DEJAVU_SANS, NOTO_SANS, readFont } from "./support/fontFiles";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";
import { writePdf } from "./support/writePdf";

const PLACE = { columnId: "note", row: "1" };
const SIZE = 11;
const LINE_HEIGHT = 15;
const LEFT = 20;
const PAGE = { width: 400, height: 800 };

/** A face with what it takes to put its text on a page. */
interface Drawing {
  readonly draw: (character: string) => DrawnCharacter;
  readonly encode: (text: string) => PdfValue;
  readonly addTo: (document: PdfDocument) => PageFont;
}

function suppliedFont(file: Uint8Array): Drawing {
  const face = createFontFace(readFont(file));
  return {
    draw: face.draw,
    encode: (text) => codeString(face.encode(text)),
    addTo: (document) => document.addEmbeddedFont(face.used),
  };
}

function builtInFont(): Drawing {
  const face = createBuiltInFace(HELVETICA.regular);
  return {
    draw: face.draw,
    encode: (text) => byteString(face.encode(text)),
    addTo: (document) => document.addBuiltInFont(HELVETICA.regular.metrics),
  };
}

function createMeasurer(drawing: Drawing, policy: Partial<TextPolicy> = {}) {
  const warnings = createWarnings();
  const issues = createTextIssues(
    {
      hasSuppliedFont: true,
      missingGlyphs: "warn",
      unsupportedText: "error",
      ...policy,
    },
    warnings,
  );
  return {
    measurer: createTextMeasurer(drawing.draw, issues),
    issues,
    warnings,
  };
}

/** A page with one line under the other. */
function writeLines(
  drawing: Drawing,
  lines: readonly string[],
): Promise<Uint8Array> {
  return writePdf(async (document) => {
    const font = drawing.addTo(document);
    const content = createPageContent();
    lines.forEach((line, index) => {
      content.showText({
        font,
        size: SIZE,
        color: [0, 0, 0],
        x: LEFT,
        y: PAGE.height - (index + 1) * LINE_HEIGHT,
        text: drawing.encode(line),
      });
    });
    await document.addPage({ ...PAGE, content: content.finish() });
  });
}

const LATIN =
  "Peter’s order – 1\u202f234,50 € − café, crème brûlée and a well-known " +
  "Donaudampfschifffahrtsgesellschaft. Extra\u00adordinarily long.";
const MACEDONIAN =
  "Ќерка ѝ на Љупчо купи ѓеврек – џем, ѕвезда и 1\u202f234,50 ден. " +
  "Северно-македонски најнепротивконституционотворствувателно.";
const MIXED =
  "Đurđica Čović šalje žuti ključ. Ταΐζω τη γάτα, είπε ο Ωρίων. Zażółć " +
  "gęślą jaźń, Őű ğış ₺ ₽. A\u030aa\u0301 б\u0301 😀 漢字かな";

describe.each<[string, () => Drawing, readonly string[]]>([
  ["Helvetica", builtInFont, [LATIN]],
  ["Noto Sans", () => suppliedFont(NOTO_SANS), [LATIN, MACEDONIAN, MIXED]],
  ["DejaVu Sans", () => suppliedFont(DEJAVU_SANS), [LATIN, MACEDONIAN, MIXED]],
])("wrapped text in %s", (_, createDrawing, texts) => {
  const BOX_WIDTH = 90;

  const wrapAll = (drawing: Drawing) => {
    const { measurer } = createMeasurer(drawing);
    const lines = texts.flatMap((text) =>
      measurer
        .wrap(measurer.prepare(text, PLACE), BOX_WIDTH / SIZE)
        .map((line) => line.text),
    );
    return { lines, measure: measurer.measure };
  };

  test("is as wide as a reader finds it", async () => {
    const drawing = createDrawing();
    const { lines, measure } = wrapAll(drawing);

    const bytes = await writeLines(drawing, lines);

    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    const read = (await readPdf(bytes)).pages[0]?.texts ?? [];
    expect(read).toHaveLength(lines.length);
    lines.forEach((line, index) => {
      // pdf.js leaves a soft hyphen in an embedded font out of the text.
      const isLeftOut =
        line.endsWith(SOFT_HYPHEN) && read[index]?.text.endsWith("-") !== true;
      const seen = isLeftOut ? line.slice(0, -1) : line;
      const difference = (read[index]?.width ?? 0) - measure(seen) * SIZE;
      expect(Math.abs(difference), line).toBeLessThan(0.1);
      expect(measure(line) * SIZE).toBeLessThanOrEqual(BOX_WIDTH + 0.001);
    });
  });

  test("leaves nothing drawn outside its box", async () => {
    const drawing = createDrawing();
    const { lines } = wrapAll(drawing);

    const [page] = await renderPdf(await writeLines(drawing, lines));

    const inkIn = (from: number, to: number) => {
      for (let y = 0; y < PAGE.height; y += 1) {
        for (let x = from; x < to; x += 1) {
          if ((page?.colorAt(x, y)[0] ?? 255) < 128) return true;
        }
      }
      return false;
    };
    // A glyph's edge may pass its own width by a fraction of a point.
    expect(inkIn(LEFT, LEFT + BOX_WIDTH)).toBe(true);
    expect(inkIn(LEFT + BOX_WIDTH + 1, PAGE.width)).toBe(false);
    expect(inkIn(0, LEFT - 1)).toBe(false);
  });
});

describe("text in a supplied font", () => {
  test("wrapped Macedonian copies out as it was", async () => {
    const drawing = suppliedFont(NOTO_SANS);
    const { measurer, issues, warnings } = createMeasurer(drawing);
    const text = "Нарачка бр. 17: Љупчо Ѓорѓиевски, Скопје – ќе се испорача.";
    const lines = measurer
      .wrap(measurer.prepare(text, PLACE), 10)
      .map((line) => line.text);

    issues.check();
    const [page] = (await readPdf(await writeLines(drawing, lines))).pages;

    expect(lines.length).toBeGreaterThan(2);
    expect(page?.texts.map((read) => read.text).join(" ")).toBe(text);
    expect(warnings.messages()).toEqual([]);
  });

  test("a look-alike copies out as the character it stands for", async () => {
    const font = readFont(NOTO_SANS);
    const lacking = new Set([0x2212, 0x202f, 0x2011]);
    const face = createFontFace({
      ...font,
      glyphOf: (codePoint) =>
        lacking.has(codePoint) ? 0 : font.glyphOf(codePoint),
    });
    const drawing: Drawing = {
      draw: face.draw,
      encode: (text) => codeString(face.encode(text)),
      addTo: (document) => document.addEmbeddedFont(face.used),
    };
    const { measurer, warnings } = createMeasurer(drawing);
    const text = measurer.prepare("−5 a‑b", PLACE);

    const { pages } = await readPdf(await writeLines(drawing, [text]));

    expect(pages[0]?.texts[0]?.text).toBe("−5 a‑b");
    expect(face.draw("−")).toEqual(face.draw("–"));
    expect(face.draw("\u202f")).toEqual(face.draw(" "));
    expect(warnings.messages()).toEqual([]);
  });

  test("a character the font lacks is a box, with a warning", () => {
    const { measurer, issues, warnings } = createMeasurer(
      suppliedFont(NOTO_SANS),
    );
    const text = measurer.prepare("Љ 漢", PLACE);

    issues.check();

    expect(text).toBe("Љ 漢");
    expect(warnings.messages()[0]).toContain('"漢", first in column "note"');
  });

  test("a letter the font lacks is refused when the app asks for that", () => {
    const { measurer, issues } = createMeasurer(suppliedFont(NOTO_SANS), {
      missingGlyphs: "error",
    });
    measurer.prepare("漢", PLACE);

    expect(issues.check).toThrow(
      expect.objectContaining({ code: "missing-glyph" }),
    );
  });

  test("Hebrew the font has is still not drawn as letters", async () => {
    const drawing = suppliedFont(DEJAVU_SANS);
    const { measurer, warnings } = createMeasurer(drawing, {
      unsupportedText: "replace",
    });
    const text = measurer.prepare("12 שלום", PLACE);

    const { pages } = await readPdf(await writeLines(drawing, [text]));

    expect(pages[0]?.texts[0]?.text).toBe("12 \ufffd\ufffd\ufffd\ufffd");
    // As wide as the font's box, though it has a glyph for U+FFFD.
    expect(drawing.draw("\ufffd")).toEqual({
      width: drawing.draw("\u{10ffff}").width,
      isMissing: true,
    });
    expect(warnings.messages()[0]).toContain("Hebrew");
  });
});

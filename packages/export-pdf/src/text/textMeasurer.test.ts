import { describe, expect, test } from "vitest";

import { createWarnings, PdfExportError } from "../errors";
import { HELVETICA } from "../font/builtInFonts";
import { createBuiltInFace } from "./builtInFace";
import { createTextIssues, type TextPolicy } from "./textIssues";
import { createTextMeasurer } from "./textMeasurer";

const PLACE = { columnId: "customer", row: "1001" };

/** The built-in regular face, in an export of its own. */
function setUp(policy: Partial<TextPolicy> = {}) {
  const warnings = createWarnings();
  const issues = createTextIssues(
    {
      hasSuppliedFont: false,
      missingGlyphs: "warn",
      unsupportedText: "error",
      ...policy,
    },
    warnings,
  );
  const face = createBuiltInFace(HELVETICA.regular);
  const measurer = createTextMeasurer(face.draw, issues);
  return { face, issues, measurer, warnings };
}

/** What `task` throws, which has to be an error of the writer's. */
function errorOf(task: () => void): PdfExportError {
  try {
    task();
  } catch (error) {
    if (error instanceof PdfExportError) return error;
    throw error;
  }
  throw new Error("Nothing was thrown.");
}

describe("measuring", () => {
  test("adds up the widths of a line", () => {
    const { measurer } = setUp();
    const text = measurer.prepare("Total", PLACE);

    expect(measurer.measure(text)).toBeCloseTo(2.223);
    expect(measurer.widestLine(text)).toBeCloseTo(2.223);
    expect(measurer.measure("")).toBe(0);
  });

  test("takes each line and word for itself", () => {
    const { measurer } = setUp();
    const text = measurer.prepare("mm m\r\nm  ", PLACE);

    expect(measurer.widestLine(text)).toBeCloseTo(3 * 0.833 + 0.278);
    expect(measurer.widestWord(text)).toBeCloseTo(2 * 0.833);
  });

  test("does not count a break mark that is not drawn", () => {
    const { measurer } = setUp();
    const text = measurer.prepare("m\u00adm\u200bm", PLACE);

    expect(measurer.widestLine(text)).toBeCloseTo(3 * 0.833);
    expect(measurer.wrap(text, Infinity)).toEqual([
      { text: "mmm", endsWord: false },
    ]);
    const [first] = measurer.wrap(text, 1.5);
    expect(measurer.measure(first?.text ?? "")).toBeCloseTo(0.833 + 0.333);
  });

  test("a line of the box's own width stays whole", () => {
    const { measurer } = setUp();
    const text = measurer.prepare("Ann Smith-Brown, 12.30 €", PLACE);

    // As a layout does: to points with padding, and back.
    const box = measurer.widestLine(text) * 9 + 10;
    expect(measurer.wrap(text, (box - 10) / 9)).toEqual([
      { text, endsWord: false },
    ]);
  });
});

describe("shortening", () => {
  const { measurer } = setUp();
  const line = measurer.prepare("Deliver to the back door", PLACE);

  test("ends a line in a mark that fits with it", () => {
    for (const width of [1.5, 4, 7, 9]) {
      const short = measurer.shorten(line, width);
      const kept = short.slice(0, -1);

      expect(short.endsWith("…")).toBe(true);
      expect(line.startsWith(kept)).toBe(true);
      expect(kept).toBe(kept.trimEnd());
      expect(measurer.measure(short)).toBeLessThanOrEqual(width);
    }
  });

  test("keeps all of a line there is room for", () => {
    expect(measurer.shorten(line, 100)).toBe(`${line}…`);
    expect(measurer.shorten("back\u00ad", 100)).toBe("back…");
  });

  test("leaves the mark alone where there is no room", () => {
    expect(measurer.shorten(line, 0.1)).toBe("…");
  });
});

describe("the built-in fonts", () => {
  test("draw what they lack with what looks like it", () => {
    const { face, issues, measurer, warnings } = setUp({
      missingGlyphs: "error",
    });
    const text = measurer.prepare("−1\u202f234\u20095\u2003a‑b‐c", PLACE);

    expect(face.encode(text)).toBe("\x961 234 5 a-b-c");
    expect(measurer.measure(text)).toBeCloseTo(
      HELVETICA.regular.measure(face.encode(text)),
    );
    expect(issues.check).not.toThrow();
    expect(warnings.messages()).toEqual([]);
  });

  test.each(["Љубов", "Čović", "Łódź", "Ωμέγα", "₺", "漢"])(
    "refuse %s, whatever is said of missing characters",
    (text) => {
      const { issues, measurer } = setUp({ missingGlyphs: "warn" });
      measurer.prepare("Total", PLACE);
      measurer.prepare(text, PLACE);

      expect(errorOf(issues.check).code).toBe("font-required");
    },
  );

  test("the refusal has the characters of all the text", () => {
    const { issues, measurer } = setUp();
    measurer.prepare("Total 😀", { columnId: "note", row: "1" });
    measurer.prepare("Љу", PLACE);
    measurer.prepare("убо", { columnId: "note", row: "2" });

    expect(errorOf(issues.check).message).toContain(
      '"Љ", "у", "б" and 1 more, first in column "customer", row "1001"',
    );
  });

  test("draw a question mark for a picture, with one warning", () => {
    const { face, issues, measurer, warnings } = setUp();
    const text = measurer.prepare("ok 😀✂️", PLACE);
    measurer.prepare("😀", { columnId: "note", row: "2" });

    expect(face.encode(text)).toBe("ok ??");
    expect(measurer.measure(text)).toBeCloseTo(
      HELVETICA.regular.measure("ok ??"),
    );
    expect(issues.check).not.toThrow();
    expect(warnings.messages()).toHaveLength(1);
    expect(warnings.messages()[0]).toContain('"😀", "✂", first in column');
  });

  test("refuse a picture when the app asks for that", () => {
    const { issues, measurer, warnings } = setUp({ missingGlyphs: "error" });
    measurer.prepare("ok 😀", PLACE);

    expect(errorOf(issues.check).code).toBe("missing-glyph");
    expect(warnings.messages()).toEqual([]);
  });
});

describe("text that cannot be laid out", () => {
  test.each([
    ["Arabic", "رقم ١٢"],
    ["Hebrew", "הזמנה 12"],
  ])("%s is refused at once", (script, text) => {
    const { measurer } = setUp();

    const { code, message } = errorOf(() => measurer.prepare(text, PLACE));

    expect(code).toBe("unsupported-text");
    expect(message).toContain(`row "1001" has ${script} text`);
  });

  test("is replaced when the app asks for that, with one warning", () => {
    const { face, issues, measurer, warnings } = setUp({
      missingGlyphs: "error",
      unsupportedText: "replace",
    });
    const texts = ["No. 12 שלום", "שלום"].map((text) =>
      face.encode(measurer.prepare(text, PLACE)),
    );

    expect(texts).toEqual(["No. 12 ????", "????"]);
    expect(issues.check).not.toThrow();
    expect(warnings.messages()).toHaveLength(1);
    expect(warnings.messages()[0]).toContain("Hebrew, first in column");
  });
});

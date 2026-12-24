import { describe, expect, test } from "vitest";

import { PdfExportError } from "../src/errors";
import { buildFontFile } from "../src/font/fontFile";
import {
  compositeOf,
  DEJAVU_SANS,
  editedFont,
  type FontTables,
  NOTO_SANS,
  packed,
  readFont,
  setUint16,
  tablePlaces,
  tablesOf,
  tinyFont,
} from "./support/fontFiles";

const SAMPLE = "Нарачки Čćđšž Ωμέγα ﬁ \u{1df00}";

const glyphsOf = (font: ReturnType<typeof readFont>, text: string) =>
  Array.from(text, (character) => font.glyphOf(character.codePointAt(0) ?? 0));

/** Does everything the writer does with a font file. */
function use(bytes: Uint8Array): Uint8Array {
  const font = readFont(bytes);
  const glyphs = glyphsOf(font, SAMPLE);
  glyphs.forEach(font.advanceOf);
  return font.subset(glyphs);
}

function errorOf(task: () => unknown): PdfExportError {
  try {
    task();
  } catch (error) {
    if (error instanceof PdfExportError) return error;
    throw error;
  }
  throw new Error("Nothing was thrown.");
}

const errorWith = (edit: (tables: FontTables) => void, font = NOTO_SANS) =>
  errorOf(() => use(editedFont(font, edit)));

/** Numbers from 0 to 1, the same on every run. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("reading", () => {
  test("gives the font's metrics in thousandths of its size", () => {
    expect(readFont(NOTO_SANS).metrics).toEqual({
      name: "NotoSans-Regular",
      ascent: 1069,
      descent: -293,
      capHeight: 714,
      italicAngle: 0,
      boundingBox: [-621, -508, 2800, 1067],
    });
    const { ascent, capHeight, name } = readFont(DEJAVU_SANS).metrics;
    expect(name).toBe("DejaVuSans");
    expect(ascent).toBeCloseTo(928.2, 1);
    // Its version of the table does not say, so it follows from the ascent.
    expect(capHeight).toBeCloseTo(0.7 * ascent, 5);
  });

  test("finds characters in the first plane and beyond it", () => {
    const font = readFont(NOTO_SANS);
    const [space = 0, letter = 0, beyond, missing] = glyphsOf(
      font,
      " A\u{1df00}\u{1f600}",
    );

    expect(font.advanceOf(space)).toBe(260);
    expect(font.advanceOf(letter)).toBe(639);
    expect(beyond).toBeGreaterThan(0);
    expect(missing).toBe(0);
  });

  test("the two kinds of character map agree", () => {
    const full = readFont(NOTO_SANS);
    const firstPlane = readFont(
      editedFont(NOTO_SANS, (tables) => {
        // The font's records are for formats 4, 12, 4 and 12.
        for (const record of [4 + 8, 4 + 3 * 8]) {
          setUint16(tables, "cmap", record, 1);
        }
      }),
    );
    const codePoints = Array.from({ length: 0x10000 }, (_, code) => code);

    expect(codePoints.map(firstPlane.glyphOf)).toEqual(
      codePoints.map(full.glyphOf),
    );
    expect(firstPlane.glyphOf(0x1df00)).toBe(0);
  });

  test("reads short outline offsets", () => {
    const tables = tinyFont([compositeOf(1), new Uint8Array(12)]);
    tables.set("loca", packed([0, 2], [8, 2], [14, 2]));
    setUint16(tables, "head", 50, 0);

    expect(
      tablesOf(readFont(buildFontFile(tables)).subset([1])).get("glyf"),
    ).toHaveLength(16 + 12);
  });

  test("needs no name, no OS/2 and no post table", () => {
    const font = readFont(
      editedFont(NOTO_SANS, (tables) => {
        ["name", "OS/2", "post"].forEach((tag) => tables.delete(tag));
      }),
    );

    expect(font.metrics).toMatchObject({ name: "Font", italicAngle: 0 });
    expect(font.metrics.capHeight).toBeCloseTo(0.7 * 1069, 5);
  });
});

describe("a subset", () => {
  test("has the missing glyph, the glyphs asked for and their parts", () => {
    const outlines = [
      new Uint8Array(12),
      compositeOf(3, 2),
      new Uint8Array(20),
      compositeOf(4),
      new Uint8Array(24),
      new Uint8Array(400),
    ];
    const font = readFont(buildFontFile(tinyFont(outlines)));
    const subset = tablesOf(font.subset([1, 2, 2]));

    // 0, then the three asked for, then 3 and the 4 it is made of.
    expect(subset.get("maxp")?.subarray(4, 6)).toEqual(packed([6, 2]));
    expect(subset.get("glyf")).toEqual(
      buildGlyf([
        new Uint8Array(12),
        compositeOf(4, 2),
        new Uint8Array(20),
        new Uint8Array(20),
        compositeOf(5),
        new Uint8Array(24),
      ]),
    );
  });

  test("keeps what draws the outlines and leaves the rest out", () => {
    expect([...tablesOf(use(DEJAVU_SANS)).keys()]).toEqual([
      "OS/2",
      "cvt ",
      "fpgm",
      "glyf",
      "head",
      "hhea",
      "hmtx",
      "loca",
      "maxp",
      "prep",
    ]);
  });

  test("is the same from a Buffer, which it leaves as it was", () => {
    const buffer = Buffer.from(NOTO_SANS);

    expect(use(buffer)).toEqual(use(NOTO_SANS));
    expect(buffer.equals(NOTO_SANS)).toBe(true);
  });

  test("sums to the number the specification gives", () => {
    const subset = use(NOTO_SANS);
    const view = new DataView(subset.buffer);
    let sum = 0;
    for (let offset = 0; offset < subset.length; offset += 4) {
      sum = (sum + view.getUint32(offset)) >>> 0;
    }

    expect(sum).toBe(0xb1b0afba);
  });

  function buildGlyf(outlines: readonly Uint8Array[]): Uint8Array {
    return tinyFont(outlines).get("glyf") ?? new Uint8Array();
  }
});

describe("a file of another kind", () => {
  const text = (content: string) =>
    Uint8Array.from(content, (character) => character.charCodeAt(0));

  test.each([
    ["OTTO\0\x0a", "CFF (PostScript) outlines"],
    ["wOF2\0\x01", "web font (.woff2)"],
    ["wOFF\0\x01", "web font (.woff)"],
    ["ttcf\0\x01", "collection (.ttc)"],
    ["<!doctype html>", "such as a web page"],
    ['{"error":404}', "such as a web page"],
    ["no", "is not a TrueType (.ttf) file"],
  ])("%j is refused", (content, problem) => {
    const { code, message } = errorOf(() => readFont(text(content)));

    expect(code).toBe("font-unsupported");
    expect(message).toContain('The font "/fonts/Test.ttf" (fonts.regular) ');
    expect(message).toContain(problem);
  });

  test("an empty one is refused", () => {
    expect(errorOf(() => readFont(new Uint8Array()))).toMatchObject({
      code: "font-invalid",
      message: 'The font "/fonts/Test.ttf" (fonts.regular) is empty.',
    });
  });

  test("a symbol font is refused", () => {
    const { code, message } = errorWith((tables) => {
      // Every record becomes one of the Windows platform's symbol encoding.
      for (let record = 4; record < 4 + 4 * 8; record += 8) {
        setUint16(tables, "cmap", record, 3);
        setUint16(tables, "cmap", record + 2, 0);
      }
    });

    expect(code).toBe("font-unsupported");
    expect(message).toContain("does not say which Unicode characters");
  });
});

describe("embedding permission", () => {
  /** `OS/2` with a version and an `fsType`. */
  const permitting = (version: number, permission: number) =>
    editedFont(NOTO_SANS, (tables) => {
      setUint16(tables, "OS/2", 0, version);
      setUint16(tables, "OS/2", 8, permission);
    });

  test.each([
    [4, 0x0002, "does not allow embedding (OS/2 fsType 2)"],
    [4, 0x0100, "only the characters used (OS/2 fsType 256)"],
    [2, 0x0208, "embedding its outlines (OS/2 fsType 520)"],
  ])("version %i with %i is refused", (version, permission, problem) => {
    const { code, message } = errorOf(() =>
      readFont(permitting(version, permission)),
    );

    expect(code).toBe("font-embedding-forbidden");
    expect(message).toContain('The font "NotoSans-Regular" (fonts.regular)');
    expect(message).toContain(problem);
  });

  test.each([
    [4, 0],
    [4, 4],
    [4, 8],
    [2, 0x0006],
    [1, 0x0300],
  ])("version %i with %i is allowed", (version, permission) => {
    expect(() => readFont(permitting(version, permission))).not.toThrow();
  });
});

describe("a damaged file", () => {
  test.each<[string, (tables: FontTables) => void, string]>([
    [
      "without outlines",
      (tables) => tables.delete("glyf"),
      'has no "glyf" table',
    ],
    [
      "with a cut table",
      (tables) => tables.set("hhea", new Uint8Array(20)),
      'its "hhea" table ends at byte 20',
    ],
    [
      "without head's number",
      (tables) => {
        setUint16(tables, "head", 12, 0);
      },
      'its "head" table does not have the number',
    ],
    [
      "without units",
      (tables) => {
        setUint16(tables, "head", 18, 0);
      },
      "gives the size as 0 units",
    ],
    [
      "with an unknown offset format",
      (tables) => {
        setUint16(tables, "head", 50, 2);
      },
      "unknown offset format 2",
    ],
    [
      "without glyphs",
      (tables) => {
        setUint16(tables, "maxp", 4, 0);
      },
      "counts no glyphs",
    ],
    [
      "with more glyphs than places",
      (tables) => {
        setUint16(tables, "maxp", 4, 0xffff);
      },
      'its "hmtx" table ends',
    ],
    [
      "with more widths than glyphs",
      (tables) => {
        setUint16(tables, "hhea", 34, 0xffff);
      },
      "gives 65535 widths for 4503 glyphs",
    ],
    [
      "with outlines out of order",
      (tables) => {
        setUint16(tables, "loca", 40, 0x0001);
      },
      'its "loca" table places glyph',
    ],
    [
      "with a character map elsewhere",
      (tables) => {
        setUint16(tables, "cmap", 8, 0x7fff);
      },
      'its "cmap" table ends',
    ],
  ])("%s", (_, edit, problem) => {
    const { code, message } = errorWith(edit);

    expect(code).toBe("font-invalid");
    expect(message).toContain("is damaged: ");
    expect(message).toContain(problem);
  });

  const useLetters = (tables: FontTables, letters = "A") => {
    const font = readFont(buildFontFile(tables));
    return font.subset(glyphsOf(font, letters));
  };

  test("a character with a glyph the font lacks", () => {
    const tables = tinyFont([new Uint8Array(12), new Uint8Array(12)]);
    setUint16(tables, "cmap", 38, 7);

    expect(errorOf(() => useLetters(tables)).message).toContain(
      "gives a character glyph 7, of 2",
    );
  });

  test("a glyph made of one the font lacks", () => {
    const tables = tinyFont([new Uint8Array(12), compositeOf(9)]);

    expect(errorOf(() => useLetters(tables)).message).toContain(
      "glyph 1 is made of glyph 9, of 2",
    );
  });

  test("a glyph made of itself, by way of another", () => {
    const tables = tinyFont([
      new Uint8Array(12),
      compositeOf(2),
      compositeOf(1),
    ]);

    expect(errorOf(() => useLetters(tables)).message).toContain(
      "a glyph made of itself",
    );
  });

  test("glyphs nested eight deep are the most", () => {
    const nested = (depth: number) =>
      tinyFont([
        new Uint8Array(12),
        ...Array.from({ length: depth }, (_, index) => compositeOf(index + 2)),
        new Uint8Array(12),
      ]);

    expect(() => useLetters(nested(8))).not.toThrow();
    expect(errorOf(() => useLetters(nested(9))).code).toBe("font-invalid");
  });

  test("one huge outline for every character", () => {
    const font = readFont(
      buildFontFile(tinyFont([new Uint8Array(12), new Uint8Array(1_000_000)])),
    );

    expect(
      errorOf(() => font.subset(new Array<number>(60_000).fill(1))),
    ).toMatchObject({ code: "font-invalid" });
  });
});

describe("a cut or altered file", () => {
  const FONT_CODES = [
    "font-invalid",
    "font-unsupported",
    "font-embedding-forbidden",
  ];

  test("cut anywhere, it fails and says why", () => {
    const boundaries = Array.from(
      tablePlaces(NOTO_SANS).values(),
      ({ offset }) => offset,
    );
    const lengths = [
      ...Array.from({ length: 300 }, (_, length) => length),
      ...boundaries.flatMap((offset) => [offset - 1, offset, offset + 1]),
      ...Array.from({ length: 200 }, (_, part) =>
        Math.floor((NOTO_SANS.length * part) / 200),
      ),
    ];

    for (const length of lengths) {
      const { code, message } = errorOf(() =>
        use(NOTO_SANS.subarray(0, length)),
      );
      expect(FONT_CODES).toContain(code);
      expect(message).toContain("/fonts/Test.ttf");
    }
  });

  test.each([
    ["Noto Sans", NOTO_SANS],
    ["DejaVu Sans", DEJAVU_SANS],
  ])("%s, altered anywhere, is used or fails and says why", (_, font) => {
    const random = createRandom(1);
    const altered = font.slice();
    const places = [
      { offset: 0, length: 12 + 16 * 20 },
      ...tablePlaces(font).values(),
    ];
    let failures = 0;
    for (let round = 0; round < 4000; round += 1) {
      const place = places[round % places.length] ?? { offset: 0, length: 1 };
      // Half of the changes are near a table's start, where its counts are.
      const reach = round % 2 === 0 ? Math.min(place.length, 64) : place.length;
      const changed = Array.from(
        { length: 1 + Math.floor(random() * 4) },
        () => place.offset + Math.floor(random() * reach),
      );
      for (const offset of changed) altered[offset] = random() * 256;
      try {
        use(altered);
      } catch (error) {
        failures += 1;
        if (!(error instanceof PdfExportError)) throw error;
        expect(FONT_CODES).toContain(error.code);
      }
      for (const offset of changed) altered[offset] = font[offset] ?? 0;
    }
    expect(failures).toBeGreaterThan(100);
  });
});

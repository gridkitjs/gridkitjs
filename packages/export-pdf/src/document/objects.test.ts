import { describe, expect, test } from "vitest";

import {
  byteString,
  codeString,
  dateString,
  hexString,
  pdfArray,
  pdfBoolean,
  pdfDictionary,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
  textString,
} from "./objects";

describe("pdfNumber", () => {
  test.each([
    [0, "0"],
    [595.28, "595.28"],
    [12.345, "12.35"],
    [-3.5, "-3.5"],
    [1 / 3, "0.33"],
    [2_147_483_647, "2147483647"],
  ])("writes %d as %s", (value, written) => {
    expect(pdfNumber(value)).toBe(written);
  });

  test.each([-0, -0.001, 1e-7, -1e-7, 5e-324])(
    "writes %d as 0, with no sign or exponent",
    (value) => {
      expect(pdfNumber(value)).toBe("0");
    },
  );

  test("keeps the places it is asked for", () => {
    expect(pdfNumber(0.933333, 3)).toBe("0.933");
  });

  test.each([Number.NaN, Infinity, -Infinity, 1e21])(
    "refuses %d, which PDF has no way to write",
    (value) => {
      expect(() => pdfNumber(value)).toThrow(RangeError);
    },
  );
});

describe("pdfName", () => {
  test("keeps the characters a name may hold", () => {
    expect(pdfName("Helvetica-BoldOblique")).toBe("/Helvetica-BoldOblique");
    expect(pdfName("ABCDEF+Noto_Sans.1")).toBe("/ABCDEF+Noto_Sans.1");
  });

  test("escapes white space, delimiters and #", () => {
    expect(pdfName("a b#c")).toBe("/a#20b#23c");
    expect(pdfName("()<>[]{}/%")).toBe("/#28#29#3C#3E#5B#5D#7B#7D#2F#25");
  });

  test("writes characters outside ASCII as UTF-8", () => {
    expect(pdfName("é😀")).toBe("/#C3#A9#F0#9F#98#80");
  });
});

describe("byteString", () => {
  test("escapes the brackets and the backslash", () => {
    expect(byteString("a(b)c\\")).toBe("(a\\(b\\)c\\\\)");
  });

  test("writes bytes outside printable ASCII in octal", () => {
    expect(byteString("\n\x00\x7f\xe9")).toBe("(\\012\\000\\177\\351)");
  });

  test("an octal escape ends before a digit that follows it", () => {
    expect(byteString("\x011")).toBe("(\\0011)");
  });
});

test("codeString writes two bytes for each code", () => {
  expect(codeString([1, 0xabcd])).toBe("<0001ABCD>");
  expect(codeString([])).toBe("<>");
});

describe("text and dates", () => {
  test("writes text as UTF-16BE with a byte order mark", () => {
    expect(textString("Aч")).toBe("<FEFF00410447>");
    expect(textString("😀")).toBe("<FEFFD83DDE00>");
    expect(textString("")).toBe("<FEFF>");
  });

  test("replaces a lone surrogate, which UTF-16 cannot hold", () => {
    expect(textString("\ud800")).toBe("<FEFFFFFD>");
  });

  test("writes a date in UTC", () => {
    expect(dateString(new Date("2026-03-04T06:07:08.999+01:00"))).toBe(
      "(D:20260304050708Z)",
    );
  });

  test("refuses a date PDF cannot hold", () => {
    expect(() => dateString(new Date(Number.NaN))).toThrow(RangeError);
    expect(() => dateString(new Date(Date.UTC(10_000, 0)))).toThrow(RangeError);
  });
});

describe("containers", () => {
  test("nest", () => {
    expect(
      pdfDictionary({
        Type: pdfName("Page"),
        Parent: pdfReference(2),
        MediaBox: pdfNumbers([0, 0, 200, 100]),
        Lang: undefined,
        Marked: pdfBoolean(true),
        ID: pdfArray([hexString([0, 255]), hexString([])]),
      }),
    ).toBe(
      "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Marked true /ID [<00FF> <>]>>",
    );
  });
});

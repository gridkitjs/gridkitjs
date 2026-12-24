import { describe, expect, test } from "vitest";

import { HELVETICA } from "./builtInFonts";

const width = (font: keyof typeof HELVETICA, text: string) =>
  Math.round(
    HELVETICA[font].measure(HELVETICA[font].encode(text).bytes) * 1000,
  );

describe("encode", () => {
  test("writes Western European text one byte a character", () => {
    expect(HELVETICA.regular.encode("Aé €žŸ–")).toEqual({
      bytes: "A\xe9 \x80\x9e\x9f\x96",
      missing: [],
    });
  });

  test("reports each character it has no code for, once", () => {
    expect(HELVETICA.regular.encode("Љубов Čakovec 😀, Љ")).toEqual({
      bytes: " akovec , ",
      missing: ["Љ", "у", "б", "о", "в", "Č", "😀"],
    });
  });

  test("has no code for controls, nor for the gaps in the encoding", () => {
    const text = "\n\t\x7f\x81\x8d\x8f\x90\x9d";
    expect(HELVETICA.regular.encode(text)).toEqual({
      bytes: "",
      missing: Array.from(text),
    });
  });
});

describe("measure", () => {
  // Widths as listed in Adobe's Helvetica.afm and Helvetica-Bold.afm.
  test.each([
    ["'", 191, 238],
    ["@", 1015, 975],
    ["A", 667, 722],
    ["m", 833, 889],
    ["€", 556, 556],
    ["•", 350, 350],
    ["¶", 537, 556],
    ["š", 500, 556],
    ["œ", 944, 944],
    ["½", 834, 834],
    ["ß", 611, 611],
    ["ø", 611, 611],
  ])("%s is %d wide, and %d in bold", (character, regular, bold) => {
    expect(width("regular", character)).toBe(regular);
    expect(width("italic", character)).toBe(regular);
    expect(width("bold", character)).toBe(bold);
    expect(width("boldItalic", character)).toBe(bold);
  });

  test("adds up a text's widths", () => {
    expect(width("regular", "Total")).toBe(611 + 556 + 278 + 556 + 222);
    expect(width("regular", "")).toBe(0);
  });

  test("gives every character it can encode a width", () => {
    const font = HELVETICA.regular;
    for (let codePoint = 0; codePoint <= 0xffff; codePoint += 1) {
      const { bytes } = font.encode(String.fromCharCode(codePoint));
      if (bytes !== "") expect(font.measure(bytes)).toBeGreaterThan(0);
    }
  });
});

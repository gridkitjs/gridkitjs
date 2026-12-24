import { describe, expect, test } from "vitest";

import { cleanText, isAlwaysClean } from "./cleanText";

describe("cleanText", () => {
  test.each([
    ["composes accented letters", "Ќе Cˇ e\u0301 и\u0306", "Ќе Cˇ \u00e9 й"],
    ["keeps a mark no letter takes", "б\u0301", "б\u0301"],
    [
      "makes every line end one",
      "a\r\nb\rc\u2028d\u2029e\u0085f\vg",
      "a\nb\nc\nd\ne\nf\ng",
    ],
    ["makes a tab a space", "a\tb", "a b"],
    ["drops controls", "a\u0000b\u001bc\u007f", "abc"],
    [
      "drops direction marks and joiners",
      "\ufeffa\u200eb\u2066c\u200dd",
      "abcd",
    ],
    ["drops variation selectors", "\u2702\ufe0f", "\u2702"],
    ["keeps the marks for breaking", "a\u200bb\u00adc", "a\u200bb\u00adc"],
    ["replaces half a pair", "a\ud83db", "a\ufffdb"],
    ["replaces what is no character", "a\uffffb\u{1ffff}", "a\ufffdb\ufffd"],
    ["leaves the rest", "Љ €1\u00a0234 漢 😀", "Љ €1\u00a0234 漢 😀"],
  ])("%s", (_, text, expected) => {
    expect(cleanText(text)).toBe(expected);
  });
});

describe("isAlwaysClean", () => {
  test("is false for what cleaning changes, and for marks", () => {
    for (const character of "\t\r\u0000\u200d\u212b\u0301\u3099\u1161\ud83d") {
      expect(isAlwaysClean(character)).toBe(false);
    }
  });

  test("is false for all that composes with what is before it", () => {
    const composing = new Set<string>();
    for (let codePoint = 0; codePoint <= 0x10ffff; codePoint += 1) {
      const character = String.fromCodePoint(codePoint);
      const [, ...joined] = character.normalize("NFD");
      joined.forEach((part) => composing.add(part));
    }

    const ofOneUnit = [...composing].filter(({ length }) => length === 1);
    expect(ofOneUnit.length).toBeGreaterThan(100);
    expect(ofOneUnit.filter(isAlwaysClean)).toEqual([]);
  });
});

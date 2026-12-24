import { describe, expect, test } from "vitest";

import { replaceUnsupported, unsupportedScript } from "./scripts";

describe("unsupportedScript", () => {
  test.each([
    "Zażółć gęślą jaźń",
    "Ќерка ѝ купи ѓеврек",
    "Ταΐζω τη γάτα",
    "Բարեւ გამარჯობა",
    "漢字かなカナー、한국어ㄅ",
    "ሰላም ᏣᎳᎩ ᐃᓄᒃᑎᑐᑦ",
    "1\u202f234,50 € − ½ ✂ 😀 \u{1fae8} \ue000 a\u0301",
  ])("draws %s", (text) => {
    expect(unsupportedScript(text)).toBeUndefined();
  });

  test("lets a picture newer than the runtime through", () => {
    // Set aside for pictures, and none so far.
    expect(unsupportedScript("\u{1faff}")).toBeUndefined();
  });

  test.each([
    ["Arabic", "العربية"],
    ["Hebrew", "עברית"],
    ["Syriac", "ܣܘܪܝܝܐ"],
    ["Thaana", "ދިވެހި"],
    ["N'Ko", "ߒߞߏ"],
    ["Devanagari", "हिन्दी"],
    ["Odia", "ଓଡ଼ିଆ"],
    ["Tamil", "தமிழ்"],
    ["Thai", "ไทย"],
    ["Khmer", "ខ្មែរ"],
    ["Myanmar", "မြန်မာ"],
    ["Tibetan", "བོད་སྐད"],
    ["Mongolian", "ᠮᠣᠩᠭᠣᠯ"],
  ])("refuses %s, by its name", (script, text) => {
    expect(unsupportedScript(`No. 1 ${text}`)).toBe(script);
  });

  test("refuses a script it has no name for", () => {
    expect(unsupportedScript("\u{10900}")).toBe("unrecognised (U+10900)");
  });
});

test("replaceUnsupported puts one character for each cluster", () => {
  // The second letter has a vowel mark, which is a part of its cluster.
  expect(replaceUnsupported("No. 7: של\u05b8ום, ok")).toBe(
    "No. 7: \ufffd\ufffd\ufffd\ufffd, ok",
  );
});

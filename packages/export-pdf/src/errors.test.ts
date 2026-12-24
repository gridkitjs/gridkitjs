import { describe, expect, test } from "vitest";

import {
  createWarnings,
  type Findings,
  fontRequiredError,
  missingGlyphError,
  PdfExportError,
  unsupportedTextError,
} from "./errors";

const PLACE = { columnId: "customer", row: "1001" };

const found = (...characters: readonly string[]): Findings => ({
  items: new Set(characters),
  first: PLACE,
});

describe("PdfExportError", () => {
  test("carries its code and the error under it", () => {
    const cause = new Error("offline");
    const error = new PdfExportError("font-load", "No font.", { cause });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("PdfExportError");
    expect(error.code).toBe("font-load");
    expect(error.cause).toBe(cause);
  });
});

describe("fontRequiredError", () => {
  test("says the app must supply the font, and where the text is", () => {
    const { code, message } = fontRequiredError(found("Љ"));

    expect(code).toBe("font-required");
    expect(message).toContain('cannot draw: "Љ", first in');
    expect(message).toContain('column "customer", row "1001"');
    expect(message).toContain("GridKit ships no font: the app must supply");
    expect(message).toContain("fonts: { regular:");
  });

  test("counts the characters past the first three", () => {
    const { message } = fontRequiredError(found("Љ", "у", "б", "о", "в"));

    expect(message).toContain('"Љ", "у", "б" and 2 more');
  });

  test("names a part of the page as a place", () => {
    const { message } = fontRequiredError({
      ...found("Љ"),
      first: { part: "title" },
    });

    expect(message).toContain('"Љ", first in the title.');
  });
});

test("missingGlyphError names the characters and the option", () => {
  const { code, message } = missingGlyphError(found("😀"));

  expect(code).toBe("missing-glyph");
  expect(message).toContain('"😀", first in column "customer", row "1001"');
  expect(message).toContain('missingGlyphs: "warn"');
});

test("unsupportedTextError names the script, the place and the ways out", () => {
  const { code, message } = unsupportedTextError("Arabic", PLACE);

  expect(code).toBe("unsupported-text");
  expect(message).toMatch(/^Column "customer", row "1001" has Arabic text,/);
  expect(message).toContain('choose "Save as PDF"');
  expect(message).toContain('unsupportedText: "replace"');
  expect(unsupportedTextError("Thai", { part: "title" }).message).toMatch(
    /^The title has Thai text,/,
  );
});

describe("createWarnings", () => {
  test("has nothing to say about a sound export", () => {
    expect(createWarnings().messages()).toEqual([]);
  });

  test("gives each kind once, with everything of that kind", () => {
    const warnings = createWarnings();
    warnings.add("missing-glyph", "😀", PLACE);
    warnings.add("unsupported-text", "Thai", { part: "title" });
    warnings.add("missing-glyph", "✂", { columnId: "note", row: "2" });
    warnings.add("missing-glyph", "😀", { columnId: "note", row: "3" });

    const messages = warnings.messages();

    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatch(/^GridKit: /);
    expect(messages[0]).toContain(
      ': "😀", "✂", first in column "customer", row "1001".',
    );
    expect(messages[1]).toContain(": Thai, first in the title.");
  });

  test("lists at most twenty characters", () => {
    const warnings = createWarnings();
    for (let index = 0; index < 25; index += 1) {
      const character = String.fromCodePoint(0x1f600 + index);
      warnings.add("missing-glyph", character, PLACE);
    }

    expect(warnings.messages()[0]).toContain('"\u{1f613}" and 5 more, first');
  });
});

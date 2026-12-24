import { describe, expect, test } from "vitest";

import { fontRequiredError, PdfExportError } from "./errors";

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
  const place = { columnId: "customer", row: "1001" };

  test("says the app must supply the font, and where the text is", () => {
    const { code, message } = fontRequiredError(["Љ"], place);

    expect(code).toBe("font-required");
    expect(message).toContain('cannot draw: "Љ", first in');
    expect(message).toContain('column "customer", row "1001"');
    expect(message).toContain("GridKit ships no font: the app must supply");
    expect(message).toContain("fonts: { regular:");
  });

  test("counts the characters past the first three", () => {
    const { message } = fontRequiredError(["Љ", "у", "б", "о", "в"], place);

    expect(message).toContain('"Љ", "у", "б" and 2 more');
  });
});

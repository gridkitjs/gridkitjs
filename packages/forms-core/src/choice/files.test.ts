import { describe, expect, test } from "vitest";
import { defaultFormsMessages } from "../messages/formsMessages";
import {
  acceptsFile,
  checkFile,
  fileHint,
  fileRejectionMessage,
  formatFileSize,
  maxFilesRule,
  requiredFileRule,
  type FileFacts,
} from "./files";

const context = { locale: "en-US", messages: defaultFormsMessages };

function file(name: string, size: number, type = ""): FileFacts {
  return { name, size, type };
}

function unit(value: number, unitName: string, digits = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "unit",
    unit: unitName,
    unitDisplay: "short",
    maximumFractionDigits: digits,
  }).format(value);
}

describe("acceptsFile", () => {
  test("accepts every file without an accept", () => {
    expect(acceptsFile(undefined, file("a.exe", 1))).toBe(true);
    expect(acceptsFile(" , ", file("a.exe", 1))).toBe(true);
  });

  test("matches an extension at the end of the name, in any case", () => {
    expect(acceptsFile(".pdf", file("Report.PDF", 1))).toBe(true);
    expect(acceptsFile(".pdf", file("report.pdf.exe", 1))).toBe(false);
  });

  test("matches a type exactly, or every type under a wildcard", () => {
    const png = file("a.png", 1, "image/png");
    expect(acceptsFile("image/png", png)).toBe(true);
    expect(acceptsFile("image/*", png)).toBe(true);
    expect(acceptsFile("image/jpeg", png)).toBe(false);
    expect(acceptsFile("video/*", png)).toBe(false);
  });

  test("passes when any entry matches", () => {
    expect(acceptsFile(".pdf, image/*", file("a.png", 1, "image/png"))).toBe(
      true,
    );
    expect(acceptsFile(".pdf, image/*", file("a.txt", 1, "text/plain"))).toBe(
      false,
    );
  });

  test("refuses a file of unknown type when only types are accepted", () => {
    expect(acceptsFile("image/*", file("a", 1))).toBe(false);
  });
});

describe("checkFile", () => {
  test("passes a file within every limit", () => {
    expect(
      checkFile(file("a.png", 500, "image/png"), {
        accept: "image/*",
        maxSize: 1000,
        minSize: 100,
      }),
    ).toBeNull();
  });

  test("checks the type first", () => {
    expect(checkFile(file("a.txt", 0), { accept: ".pdf" })).toBe("type");
  });

  test("refuses an empty file unless minSize is 0", () => {
    expect(checkFile(file("a.txt", 0), {})).toBe("empty");
    expect(checkFile(file("a.txt", 0), { minSize: 10 })).toBe("empty");
    expect(checkFile(file("a.txt", 0), { minSize: 0 })).toBeNull();
  });

  test("refuses a file too large or too small", () => {
    expect(checkFile(file("a", 1001), { maxSize: 1000 })).toBe("size");
    expect(checkFile(file("a", 1000), { maxSize: 1000 })).toBeNull();
    expect(checkFile(file("a", 99), { minSize: 100 })).toBe("size");
  });
});

describe("formatFileSize", () => {
  test("prints decimal units, one decimal below ten", () => {
    expect(formatFileSize(512, "en-US")).toBe(unit(512, "byte"));
    expect(formatFileSize(1_200_000, "en-US")).toBe(unit(1.2, "megabyte", 1));
    expect(formatFileSize(5_000_000, "en-US")).toBe(unit(5, "megabyte", 1));
    expect(formatFileSize(350_400, "en-US")).toBe(unit(350, "kilobyte"));
    expect(formatFileSize(2.5e9, "en-US")).toBe(unit(2.5, "gigabyte", 1));
  });

  test("prints the locale's digits", () => {
    expect(formatFileSize(1_500, "de-DE")).toBe(
      new Intl.NumberFormat("de-DE", {
        style: "unit",
        unit: "kilobyte",
        unitDisplay: "short",
        maximumFractionDigits: 1,
      }).format(1.5),
    );
  });
});

describe("fileHint", () => {
  test("names the types and the largest size", () => {
    expect(
      fileHint({ accept: ".pdf, image/png", maxSize: 5_000_000 }, context),
    ).toBe(`PDF or PNG, up to ${unit(5, "megabyte", 1)}`);
  });

  test("names each type once, a wildcard as a kind", () => {
    expect(
      fileHint({ accept: "application/pdf, .pdf, image/*" }, context),
    ).toBe("PDF or image files");
    expect(fileHint({ accept: "image/svg+xml" }, context)).toBe("SVG");
  });

  test("says only the size without an accept, nothing without either", () => {
    expect(fileHint({ maxSize: 1000 }, context)).toBe(
      `Up to ${unit(1, "kilobyte", 1)}`,
    );
    expect(fileHint({}, context)).toBeNull();
  });
});

describe("fileRejectionMessage", () => {
  const limits = { maxSize: 1000, minSize: 10, maxFiles: 3 };

  test("names the file and the limit it broke", () => {
    expect(
      fileRejectionMessage(file("a.png", 2000), "size", limits, context),
    ).toBe(`“a.png” is larger than ${unit(1, "kilobyte", 1)}`);
    expect(
      fileRejectionMessage(file("a.png", 5), "size", limits, context),
    ).toBe(`“a.png” is smaller than ${unit(10, "byte")}`);
    expect(
      fileRejectionMessage(file("a.png", 0), "empty", limits, context),
    ).toBe("“a.png” is empty");
    expect(
      fileRejectionMessage(file("a.png", 1), "type", limits, context),
    ).toBe("“a.png” is not an accepted type");
    expect(
      fileRejectionMessage(file("a.png", 1), "count", limits, context),
    ).toBe("Up to 3 files");
  });
});

describe("file rules", () => {
  const ruleContext = { text: "", ...context };

  test("requiredFileRule refuses only an empty value", () => {
    const rule = requiredFileRule<string>();
    expect(rule(null, ruleContext)).toEqual({
      text: "Choose a file",
      code: "required",
    });
    expect(rule(["a"], ruleContext)).toBeNull();
  });

  test("maxFilesRule refuses more files than its limit", () => {
    const rule = maxFilesRule<string>(2);
    expect(rule(["a", "b"], ruleContext)).toBeNull();
    expect(rule(["a", "b", "c"], ruleContext)).toEqual({
      text: "Up to 2 files",
      code: "tooManyFiles",
    });
    expect(rule(null, ruleContext)).toBeNull();
  });
});

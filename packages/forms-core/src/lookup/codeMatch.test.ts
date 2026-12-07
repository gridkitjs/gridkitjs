import { describe, expect, test } from "vitest";

import type { ChoiceOption } from "../choice/options";
import { matchCodeIn, sameCode } from "./codeMatch";

function record(label: string, value: string = label): ChoiceOption<string> {
  return { value, label };
}

describe("sameCode", () => {
  test("trims the ends and reads inner white space as one space", () => {
    expect(sameCode("  AB 12\t", "AB 12", "en")).toBe(true);
    expect(sameCode("AB   12", "AB 12", "en")).toBe(true);
    expect(sameCode("AB12", "AB 12", "en")).toBe(false);
  });

  test("folds case, full width and accents", () => {
    expect(sameCode("ab12", "AB12", "en")).toBe(true);
    expect(sameCode("ＡＢ１２", "AB12", "en")).toBe(true);
    expect(sameCode("CAFÉ", "cafe", "en")).toBe(true);
  });

  test("keeps the Turkish dotless i apart from i in Turkish", () => {
    expect(sameCode("KIZ", "kiz", "en")).toBe(true);
    expect(sameCode("KIZ", "kiz", "tr")).toBe(false);
    expect(sameCode("KIZ", "kız", "tr")).toBe(true);
  });
});

describe("matchCodeIn", () => {
  test("is exact for the one record with the code, as the source wrote it", () => {
    const ab12 = record("AB12");
    expect(matchCodeIn([record("AB120"), ab12], " ab12 ", "en")).toEqual({
      kind: "exact",
      option: ab12,
    });
  });

  test("is several for more than one record with the code", () => {
    const upper = record("AB12", "1");
    const lower = record("ab12", "2");
    expect(matchCodeIn([upper, record("X"), lower], "Ab12", "en")).toEqual({
      kind: "several",
      options: [upper, lower],
    });
  });

  test("is partial with every record when none has the code", () => {
    const options = [record("AB120"), record("AB121")];
    expect(matchCodeIn(options, "AB12", "en")).toEqual({
      kind: "partial",
      options,
    });
  });

  test("is none with no records", () => {
    expect(matchCodeIn([], "AB12", "en")).toEqual({ kind: "none" });
  });
});

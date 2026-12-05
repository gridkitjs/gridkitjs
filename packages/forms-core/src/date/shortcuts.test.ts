import { describe, expect, test } from "vitest";

import { readDateShortcut } from "./shortcuts";
import type { PlainDate } from "./values";

const TODAYS: readonly PlainDate[] = ["2026-11-25", "2026-01-31", "2028-02-29"];

// Each row: what is typed, then the day it names at each of the three todays.
type Day = PlainDate | null;
const TABLE: readonly (readonly [string, Day, Day, Day])[] = [
  ["t", "2026-11-25", "2026-01-31", "2028-02-29"],
  ["+3", "2026-11-28", "2026-02-03", "2028-03-03"],
  ["+3d", "2026-11-28", "2026-02-03", "2028-03-03"],
  ["-3", "2026-11-22", "2026-01-28", "2028-02-26"],
  ["-1w", "2026-11-18", "2026-01-24", "2028-02-22"],
  ["+1m", "2026-12-25", "2026-02-28", "2028-03-29"],
  ["+2m", "2027-01-25", "2026-03-31", "2028-04-29"],
  ["-1y", "2025-11-25", "2025-01-31", "2027-02-28"],
  ["+1y", "2027-11-25", "2027-01-31", "2029-02-28"],
  ["s", "2026-11-01", "2026-01-01", "2028-02-01"],
  ["e", "2026-11-30", "2026-01-31", "2028-02-29"],
  ["+1ms", "2026-12-01", "2026-02-01", "2028-03-01"],
  ["-1me", "2026-10-31", "2025-12-31", "2028-01-31"],
  ["+0", "2026-11-25", "2026-01-31", "2028-02-29"],
  ["+", null, null, null],
  ["+3x", null, null, null],
  ["q", null, null, null],
];

describe("readDateShortcut", () => {
  test.each(TABLE)("%s", (typed, ...expected) => {
    expect(TODAYS.map((today) => readDateShortcut(typed, today))).toEqual(
      expected,
    );
  });

  test("ignores case and reads digits in any script and the minus sign", () => {
    expect(readDateShortcut("T", "2026-11-25")).toBe("2026-11-25");
    expect(readDateShortcut(" +1W ", "2026-11-25")).toBe("2026-12-02");
    expect(readDateShortcut("+\u{0663}", "2026-11-25")).toBe("2026-11-28");
    expect(readDateShortcut("\u{2212}3", "2026-11-25")).toBe("2026-11-22");
  });

  test("a day past the supported years is no day", () => {
    expect(readDateShortcut("+9000y", "2026-11-25")).toBe(null);
    expect(readDateShortcut("+99999999999", "2026-11-25")).toBe(null);
  });
});

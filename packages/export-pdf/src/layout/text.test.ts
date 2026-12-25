import { describe, expect, test } from "vitest";

import { textLines } from "./text";

describe("textLines", () => {
  test.each<[string, string, string[], boolean[]]>([
    ["ends a word at a space", "a b  c", ["a", "b", "c"], [true, true, false]],
    ["ends one at a line end", "a\n\nb", ["a", "", "b"], [true, true, false]],
    [
      "does not in a word that is cut",
      "aaa b",
      ["aa", "a", "b"],
      [false, true, false],
    ],
    ["does not after a hyphen", "a-b", ["a-", "b"], [false, false]],
    [
      "does not at a break mark",
      "a\u00adb\u200bc d",
      ["a\u00ad", "b", "c", "d"],
      [false, false, true, false],
    ],
    ["takes a shortened line for the last", "a b c", ["a", "…"], [true, false]],
    ["has one line that ends nothing", "a ", ["a"], [false]],
  ])("%s", (_, text, lines, ends) => {
    expect(textLines(text, lines)).toEqual(
      lines.map((line, index) => ({ text: line, endsWord: ends[index] })),
    );
  });
});

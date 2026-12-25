import { describe, expect, test } from "vitest";

import { breakLines, widestWord } from "./lineBreaking";

/** Every character is 1 wide, but for one that marks a break. */
const measure = (text: string) =>
  Array.from(text.replaceAll("\u200b", "")).length;

const wrap = (text: string, width: number) =>
  breakLines(text, width, measure).map((line) => line.text);

describe("breakLines", () => {
  test.each<[string, string, number, string[]]>([
    ["fills each line", "aa bb cc dd", 5, ["aa bb", "cc dd"]],
    ["needs no room for a space at the end", "aaaaa bb", 5, ["aaaaa", "bb"]],
    ["leaves out all the spaces at a break", "aa   bb  ", 3, ["aa", "bb"]],
    ["keeps spaces inside a line", "a  b cc", 4, ["a  b", "cc"]],
    ["keeps an indent", "  aa bb", 4, ["  aa", "bb"]],
    ["drops an indent with no room", "   aaa", 3, ["aaa"]],
    ["breaks at line ends", "a\nb\n\nc", 9, ["a", "b", "", "c"]],
    ["keeps an empty text one line", "", 5, [""]],
    ["makes one empty line of spaces", "   ", 1, [""]],
    ["breaks after a hyphen in a word", "well-known", 6, ["well-", "known"]],
    ["breaks after U+2010 and U+2013", "ab‐cd–ef", 3, ["ab‐", "cd–", "ef"]],
    [
      "keeps a minus and a date whole",
      "a -5 2026-03-04",
      10,
      ["a -5", "2026-03-04"],
    ],
    ["breaks at a zero-width space", "aaa\u200bbbb", 4, ["aaa", "bbb"]],
    ["draws no zero-width space", "aaa\u200bbbb", 6, ["aaabbb"]],
    ["shows a soft hyphen at a break", "aaa\u00adbbb", 4, ["aaa\u00ad", "bbb"]],
    ["draws no other soft hyphen", "aaa\u00adbbb", 6, ["aaabbb"]],
    [
      "counts the hyphen it shows",
      "a bbb\u00adccc",
      5,
      ["a", "bbb\u00ad", "ccc"],
    ],
    ["shows none at the end of a text", "aaa\u00ad", 9, ["aaa"]],
    ["leaves out break marks beside a space", "a\u00ad \u200bb", 1, ["a", "b"]],
    ["leaves out a hyphen with no room", "aaa\u00adbbb", 3, ["aaa", "bbb"]],
    ["holds words at a no-break space", "a b\u00a0c", 3, ["a", "b\u00a0c"]],
    ["holds a number together", "a 1\u202f234", 5, ["a", "1\u202f234"]],
    ["holds words at U+2011", "a b‑c", 3, ["a", "b‑c"]],
    ["breaks after an ideographic space", "漢　字", 1, ["漢", "字"]],
    [
      "breaks between CJK characters",
      "漢字かな한국",
      2,
      ["漢字", "かな", "한국"],
    ],
    ["breaks between characters of two units", "𠀀𠀁𠀂", 2, ["𠀀𠀁", "𠀂"]],
    [
      "starts no line with closing punctuation",
      "漢字。漢",
      2,
      ["漢", "字。", "漢"],
    ],
    ["starts no line with a small letter", "カチャカ", 2, ["カ", "チャ", "カ"]],
    [
      "ends no line with opening punctuation",
      "漢「字」漢",
      3,
      ["漢", "「字」", "漢"],
    ],
    ["cuts a word wider than the line", "abcdefgh", 3, ["abc", "def", "gh"]],
    [
      "starts such a word on a line of its own",
      "x abcde f",
      4,
      ["x", "abcd", "e f"],
    ],
    [
      "cuts between clusters",
      "e\u0301e\u0301e\u0301",
      3,
      ["e\u0301", "e\u0301", "e\u0301"],
    ],
    ["lets one cluster stick out", "ab", 0.5, ["a", "b"]],
  ])("%s", (_, text, width, expected) => {
    expect(wrap(text, width)).toEqual(expected);
  });

  test("text fits a box made to its measure", () => {
    const tenth = (text: string) => measure(text) * 0.1;
    // Added up one by one, three tenths are more than 0.3.
    expect(breakLines("a b", 0.3, tenth)).toHaveLength(1);
  });

  test.each<[string, string, number, [string, boolean][]]>([
    [
      "ends a word at a space",
      "a b  c",
      1,
      [
        ["a", true],
        ["b", true],
        ["c", false],
      ],
    ],
    [
      "ends one at a line end",
      "a\n\nb",
      9,
      [
        ["a", true],
        ["", true],
        ["b", false],
      ],
    ],
    [
      "does not in a word that is cut",
      "aaa b",
      2,
      [
        ["aa", false],
        ["a", true],
        ["b", false],
      ],
    ],
    [
      "does not after a hyphen",
      "a-b",
      2,
      [
        ["a-", false],
        ["b", false],
      ],
    ],
    [
      "does not at a break mark",
      "a\u00adb\u200bc d",
      2,
      [
        ["ab", false],
        ["c", true],
        ["d", false],
      ],
    ],
    ["has one line that ends nothing", "a ", 9, [["a", false]]],
  ])("%s", (_, text, width, expected) => {
    expect(breakLines(text, width, measure)).toEqual(
      expected.map(([line, endsWord]) => ({ text: line, endsWord })),
    );
  });

  test("makes no line wider than its box, and loses no text", () => {
    const alphabet = [
      ...Array.from("ab-–  漢字。「\u00ad\u200b\n\u00a0"),
      "e\u0301",
    ];
    // A fixed sequence, so that a failure can be repeated.
    let state = 7;
    const next = (below: number) => {
      state = (state * 48271) % 2147483647;
      return state % below;
    };
    const visible = (text: string) => text.replace(/[\s\u00ad\u200b]/gu, "");

    for (let round = 0; round < 3000; round += 1) {
      const text = Array.from(
        { length: next(30) },
        () => alphabet[next(alphabet.length)] ?? "",
      ).join("");
      const width = 2 + next(8);
      const lines = wrap(text, width);

      expect(visible(lines.join(""))).toBe(visible(text));
      for (const line of lines) {
        expect(measure(line), JSON.stringify(text)).toBeLessThanOrEqual(width);
      }
    }
  });
});

describe("widestWord", () => {
  test.each<[string, number]>([
    ["", 0],
    ["a bbb cc", 3],
    ["a\nbbbb cc", 4],
    ["well-known", 5],
    ["aaa\u00adbb", 4],
    ["漢字", 1],
    ["漢字。", 2],
  ])("%j needs %d", (text, expected) => {
    expect(widestWord(text, measure)).toBe(expected);
    const isWhole = (line: string) => measure(line) <= expected;
    expect(wrap(text, expected).every(isWhole)).toBe(true);
  });
});

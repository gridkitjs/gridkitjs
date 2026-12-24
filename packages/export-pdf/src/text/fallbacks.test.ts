import { expect, test } from "vitest";

import { drawnAs } from "./fallbacks";

const drawnWith = (glyphs: string) => (character: string) =>
  drawnAs(character, (candidate) => glyphs.includes(candidate));

test.each([
  ["a character the font has", "−", "−–-", "−"],
  ["a minus sign", "−", "–-", "–"],
  ["a minus sign, in a font without the dash", "−", "-", "-"],
  ["a hyphen", "\u2010", "-", "-"],
  ["a no-break hyphen", "\u2011", "-", "-"],
  ["a soft hyphen", "\u00ad", "-", "-"],
  ["a no-break space", "\u00a0", " ", " "],
  ["a narrow space", "\u202f", " ", " "],
  ["a character nothing looks like", "€", "E -", undefined],
  ["the stand-in for text that cannot be drawn", "\ufffd", "\ufffd", undefined],
])("%s", (_, character, glyphs, expected) => {
  expect(drawnWith(glyphs)(character)).toBe(expected);
});

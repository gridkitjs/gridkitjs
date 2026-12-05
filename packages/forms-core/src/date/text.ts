import { digitValue, isDigit } from "../number/digits";

const BIDI_MARKS = /[\u{200E}\u{200F}\u{061C}\u{2066}-\u{2069}]/gu;
const SPACES = /[\u{00A0}\u{2007}\u{2009}\u{202F}\u{3000}]/gu;
const FULL_WIDTH = /[\u{FF01}-\u{FF5E}]/gu;

/** `text` with every decimal digit, in any script, written as ASCII. */
export function asciiDigits(text: string): string {
  let result = "";
  for (const char of text) {
    result += isDigit(char) ? String(digitValue(char)) : char;
  }
  return result;
}

/**
 * `text` as the date readers take it: trimmed, direction marks dropped,
 * no-break, narrow and thin spaces as plain spaces, full-width forms
 * (which Chinese and Japanese input methods type) as ASCII, and every
 * digit as ASCII.
 */
export function cleanDateText(text: string): string {
  return asciiDigits(
    text
      .replace(BIDI_MARKS, "")
      .replace(SPACES, " ")
      .replace(FULL_WIDTH, (char) =>
        String.fromCharCode(char.charCodeAt(0) - 0xfee0),
      ),
  ).trim();
}

/** `text` lower-cased with its accents removed and a trailing dot dropped, for matching words. */
export function foldWord(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("en")
    .replace(/\.$/, "");
}

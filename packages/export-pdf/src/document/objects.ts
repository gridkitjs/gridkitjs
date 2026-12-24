import { encodeUtf8 } from "../platform";

/**
 * PDF's basic object types, as ISO 32000-1 section 7.3 writes them. Every
 * function returns ASCII, so the length of what it returns is also its size
 * in bytes.
 */
declare const syntax: unique symbol;

/** A value written in PDF's syntax, which plain text must not be taken for. */
export type PdfValue = string & { readonly [syntax]: true };

/** The number an indirect object is referred to by. */
export type ObjectId = number;

/** The largest magnitude ISO 32000-1 Annex C asks every reader to handle. */
const MAX_NUMBER = 2 ** 31 - 1;

function asValue(source: string): PdfValue {
  return source as PdfValue;
}

/** `value` rounded to `decimals` places, as `pdfNumber` writes it. */
export function roundTo(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

/**
 * A number of at most `decimals` places, two unless told otherwise: a
 * hundredth of a point is finer than any printer. PDF has no exponents, and
 * numbers in the range allowed here never need one.
 */
export function pdfNumber(value: number, decimals = 2): PdfValue {
  if (!(Math.abs(value) <= MAX_NUMBER)) {
    throw new RangeError(`PDF cannot hold the number ${String(value)}.`);
  }
  return asValue(String(roundTo(value, decimals)));
}

export function pdfBoolean(value: boolean): PdfValue {
  return asValue(String(value));
}

/** Every byte in hexadecimal: a large table's text is millions of them. */
const HEX_BYTES: readonly string[] = Array.from({ length: 0x100 }, (_, byte) =>
  byte.toString(16).padStart(2, "0").toUpperCase(),
);

function hexByte(byte: number): string {
  return HEX_BYTES[byte] ?? "";
}

/**
 * Everything a name cannot hold as it is: white space, the delimiters, `#`
 * itself, and anything outside ASCII.
 */
const ESCAPED_IN_NAME = /[^!"$&'*-.0-;=?-Z\\^-z|~]/gu;

function escapeInName(character: string): string {
  return Array.from(encodeUtf8(character), (byte) => `#${hexByte(byte)}`).join(
    "",
  );
}

/** A name, `/Name`. */
export function pdfName(name: string): PdfValue {
  return asValue(`/${name.replace(ESCAPED_IN_NAME, escapeInName)}`);
}

const ESCAPED_IN_STRING = /[\\()]|[^ -~]/g;

/**
 * A literal string, `(…)`, of bytes: each character of `bytes` stands for
 * the byte of its code, 0 to 255. For text a font draws, already in the
 * font's own encoding.
 */
export function byteString(bytes: string): PdfValue {
  const escaped = bytes.replace(ESCAPED_IN_STRING, (character) => {
    const code = character.charCodeAt(0);
    return code >= 0x20 && code < 0x7f
      ? `\\${character}`
      : `\\${code.toString(8).padStart(3, "0")}`;
  });
  return asValue(`(${escaped})`);
}

/** Bytes as a hexadecimal string, `<…>`. */
export function hexString(bytes: Iterable<number>): PdfValue {
  let hex = "";
  for (const byte of bytes) hex += hexByte(byte);
  return asValue(`<${hex}>`);
}

/** Codes of two bytes each, as text in an embedded font is written in. */
export function codeString(codes: readonly number[]): PdfValue {
  let hex = "";
  for (const code of codes) hex += hexByte(code >> 8) + hexByte(code & 0xff);
  return asValue(`<${hex}>`);
}

/** Text as UTF-16BE, in hexadecimal. */
export function utf16String(text: string): PdfValue {
  const wellFormed = text.toWellFormed();
  return codeString(
    Array.from({ length: wellFormed.length }, (_, index) =>
      wellFormed.charCodeAt(index),
    ),
  );
}

/** What makes a string UTF-16BE to a reader that expects one of text. */
const BYTE_ORDER_MARK = "\ufeff";

/**
 * Text a reader shows or reads aloud, such as a title. Not for text on a
 * page, which is written in its font's encoding.
 */
export function textString(text: string): PdfValue {
  return utf16String(BYTE_ORDER_MARK + text);
}

/** A date to the second, in UTC. */
export function dateString(date: Date): PdfValue {
  const year = date.getUTCFullYear();
  if (!(year >= 0 && year <= 9999)) {
    throw new RangeError("PDF cannot hold a date outside the years 0 to 9999.");
  }
  const digits = date.toISOString().slice(0, 19).replace(/\D/g, "");
  return asValue(`(D:${digits}Z)`);
}

export function pdfReference(id: ObjectId): PdfValue {
  return asValue(`${String(id)} 0 R`);
}

export function pdfArray(values: readonly PdfValue[]): PdfValue {
  return asValue(`[${values.join(" ")}]`);
}

export function pdfNumbers(values: readonly number[]): PdfValue {
  return pdfArray(values.map((value) => pdfNumber(value)));
}

/**
 * The entries of a dictionary by key; one that is `undefined` is left out.
 * Keys are names the format defines, or as plain, and are not escaped.
 */
export type PdfEntries = Readonly<Record<string, PdfValue | undefined>>;

export function pdfDictionary(entries: PdfEntries): PdfValue {
  // Built in place: a large table's structure is one for each of its cells.
  let written = "";
  for (const key in entries) {
    const value = entries[key];
    if (value === undefined) continue;
    written += `${written === "" ? "" : " "}/${key} ${value}`;
  }
  return asValue(`<<${written}>>`);
}

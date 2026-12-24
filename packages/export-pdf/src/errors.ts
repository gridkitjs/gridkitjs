/** Why an export failed. A minor release may add a code. */
export type PdfExportErrorCode =
  | "invalid-option"
  | "font-required"
  | "font-load"
  | "font-invalid"
  | "font-unsupported"
  | "font-embedding-forbidden"
  | "missing-glyph"
  | "unsupported-text"
  | "image-load"
  | "image-invalid"
  | "table-too-wide";

/** An export that cannot be written; its message says what to do about it. */
export class PdfExportError extends Error {
  override readonly name = "PdfExportError";
  readonly code: PdfExportErrorCode;

  constructor(
    code: PdfExportErrorCode,
    message: string,
    options?: { readonly cause?: unknown },
  ) {
    super(message, options);
    this.code = code;
  }
}

/** Where in the exported table a problem was first met. */
export interface CellPlace {
  readonly columnId: string;
  /** The data row's id, or what else names the row: `"header"`, `"total"`. */
  readonly row: string;
}

/** How many characters a message lists before it only counts the rest. */
const LISTED_CHARACTERS = 3;

function listCharacters(characters: readonly string[]): string {
  const listed = characters
    .slice(0, LISTED_CHARACTERS)
    .map((character) => `"${character}"`)
    .join(", ");
  const rest = characters.length - LISTED_CHARACTERS;
  return rest > 0 ? `${listed} and ${String(rest)} more` : listed;
}

/**
 * The export has letters, digits or currency signs outside the built-in
 * fonts' encoding, and the app supplied no font.
 */
export function fontRequiredError(
  characters: readonly string[],
  first: CellPlace,
): PdfExportError {
  return new PdfExportError(
    "font-required",
    `This export has characters PDF's built-in fonts cannot draw: ${listCharacters(characters)}, ` +
      `first in column "${first.columnId}", row "${first.row}". ` +
      "GridKit ships no font: the app must supply a TrueType (.ttf) file that covers them, " +
      'as in pdfWriter({ fonts: { regular: "/fonts/NotoSans-Regular.ttf" } }). ' +
      "See https://gridkitjs.com/docs/export-pdf/fonts.",
  );
}

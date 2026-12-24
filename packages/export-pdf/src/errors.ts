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

/** Where in an export a text is: in a cell, or in a part of the page. */
export type TextPlace =
  | CellPlace
  | {
      /** What a reader of the message calls it: `"title"`. */
      readonly part: string;
    };

/** `column "amount", row "17"`, for the middle of a sentence. */
export function describePlace(place: TextPlace): string {
  return "part" in place
    ? `the ${place.part}`
    : `column "${place.columnId}", row "${place.row}"`;
}

/** Things of one kind met in an export, each once, in the order met. */
export interface Findings {
  readonly items: ReadonlySet<string>;
  readonly first: TextPlace;
}

/** How many things an error or a warning lists before it counts the rest. */
const LISTED_IN_ERROR = 3;
const LISTED_IN_WARNING = 20;

function list(items: Iterable<string>, most: number): string {
  const all = [...items];
  const listed = all.slice(0, most).join(", ");
  const rest = all.length - most;
  return rest > 0 ? `${listed} and ${String(rest)} more` : listed;
}

function listCharacters({ items }: Findings, most: number): string {
  return list(
    Array.from(items, (character) => `"${character}"`),
    most,
  );
}

/**
 * The export has letters, digits or currency signs outside the built-in
 * fonts' encoding, and the app supplied no font.
 */
export function fontRequiredError(characters: Findings): PdfExportError {
  return new PdfExportError(
    "font-required",
    `This export has characters PDF's built-in fonts cannot draw: ${listCharacters(characters, LISTED_IN_ERROR)}, ` +
      `first in ${describePlace(characters.first)}. ` +
      "GridKit ships no font: the app must supply a TrueType (.ttf) file that covers them, " +
      'as in pdfWriter({ fonts: { regular: "/fonts/NotoSans-Regular.ttf" } }). ' +
      "See https://gridkitjs.com/docs/export-pdf/fonts.",
  );
}

/** The export has characters its font lacks, and the app wants none of those. */
export function missingGlyphError(characters: Findings): PdfExportError {
  return new PdfExportError(
    "missing-glyph",
    `This export has characters its font does not have: ${listCharacters(characters, LISTED_IN_ERROR)}, ` +
      `first in ${describePlace(characters.first)}. ` +
      'Supply a font that has them, or set missingGlyphs: "warn" to draw a box in the place of each.',
  );
}

/** The export has text in a script that cannot be laid out. */
export function unsupportedTextError(
  script: string,
  place: TextPlace,
): PdfExportError {
  const where = describePlace(place);
  return new PdfExportError(
    "unsupported-text",
    `${where.charAt(0).toUpperCase()}${where.slice(1)} has ${script} text, ` +
      "which this writer cannot lay out. " +
      'Print the grid and choose "Save as PDF" instead, ' +
      'or set unsupportedText: "replace" to draw boxes in its place.',
  );
}

/** The table has more columns than a page has room for, at any text size. */
export function tableTooWideError(columnCount: number): PdfExportError {
  return new PdfExportError(
    "table-too-wide",
    `The table's ${String(columnCount)} columns do not fit the width of a page, even with a character in each. ` +
      'Set page.fitToWidth: "auto" to split it across pages, use a larger page, or export fewer columns.',
  );
}

/** An option that cannot be used. `problem` is a sentence that names it. */
export function invalidOptionError(problem: string): PdfExportError {
  return new PdfExportError("invalid-option", `pdfWriter: ${problem}`);
}

/** What stands above and below the table takes the whole page. */
export function noRoomForTableError(): PdfExportError {
  return invalidOptionError(
    "pageHeader and pageFooter leave no room for the table. " +
      "Make them shorter, or make more room with page.size and page.margin. " +
      "pageFooter: false leaves out the page number.",
  );
}

/** A line is higher than what a page has for the table, or for its title. */
export function lineTooHighError(): PdfExportError {
  return invalidOptionError(
    "a line of text is higher than the room a page has for it. " +
      "Make fontSize or styles.cellPadding smaller, or make more room with page.size and page.margin.",
  );
}

/** The options have a column that the grid has not. */
export function unknownColumnError(
  id: string,
  known: readonly string[],
): PdfExportError {
  const ids = known.map((name) => `"${name}"`);
  return invalidOptionError(
    `columns has "${id}", which the grid has no column for. ` +
      `Its columns are ${list(ids, LISTED_IN_WARNING)}.`,
  );
}

/** Where a font file came from, for messages about it. */
export interface FontOrigin {
  /** The option that holds the file: `"fonts.regular"`. */
  readonly option: string;
  /** The address it was fetched from, if it was. */
  readonly url?: string | undefined;
}

/** Enough of an address to know it by: a `data:` one holds the whole file. */
const SHOWN_ADDRESS_LENGTH = 100;

function shortened(address: string): string {
  return address.length > SHOWN_ADDRESS_LENGTH
    ? `${address.slice(0, SHOWN_ADDRESS_LENGTH)}…`
    : address;
}

/**
 * A font file that cannot be used. `problem` completes a sentence that starts
 * with the font. `name` is what to call it, its address unless given.
 */
export function fontError(
  code: Extract<PdfExportErrorCode, `font-${string}`>,
  { option, url }: FontOrigin,
  problem: string,
  {
    name = url,
    cause,
  }: { readonly name?: string; readonly cause?: unknown } = {},
): PdfExportError {
  const font =
    name === undefined ? `in ${option}` : `"${shortened(name)}" (${option})`;
  return new PdfExportError(
    code,
    `The font ${font} ${problem}`,
    cause === undefined ? undefined : { cause },
  );
}

/** Where an image is, and its file came from, for messages about it. */
export interface ImageOrigin {
  /** The first place in the export that has it. */
  readonly place: TextPlace;
  /** The address it was fetched from, if it was. */
  readonly url?: string | undefined;
}

/**
 * An image file that cannot be used. `problem` completes a sentence that
 * starts with the image.
 */
export function imageError(
  code: Extract<PdfExportErrorCode, `image-${string}`>,
  { place, url }: ImageOrigin,
  problem: string,
  cause?: unknown,
): PdfExportError {
  const where = describePlace(place);
  const image =
    url === undefined ? `in ${where}` : `"${shortened(url)}" (${where})`;
  return new PdfExportError(
    code,
    `The image ${image} ${problem}`,
    cause === undefined ? undefined : { cause },
  );
}

/** What an export has met, by a kind of its caller's. */
export interface FindingsLog<Kind extends string> {
  readonly add: (kind: Kind, item: string, place: TextPlace) => void;
  readonly get: (kind: Kind) => Findings | undefined;
}

export function createFindingsLog<Kind extends string>(): FindingsLog<Kind> {
  const log = new Map<Kind, Findings & { readonly items: Set<string> }>();
  return {
    add: (kind, item, place) => {
      const known = log.get(kind);
      if (known === undefined) {
        log.set(kind, { items: new Set([item]), first: place });
      } else {
        known.items.add(item);
      }
    },
    get: (kind) => log.get(kind),
  };
}

/** What a finished export warns about: how each kind is put into words. */
const WARNING_TEXTS = {
  "missing-glyph": (characters: Findings) =>
    "The PDF has a box or a question mark in the place of characters its font does not have: " +
    `${listCharacters(characters, LISTED_IN_WARNING)}, first in ${describePlace(characters.first)}. ` +
    "Supply a font that has them.",
  "unsupported-text": (scripts: Findings) =>
    "The PDF has boxes or question marks in the place of text the writer cannot lay out: " +
    `${list(scripts.items, LISTED_IN_WARNING)}, first in ${describePlace(scripts.first)}. ` +
    'Print the grid and choose "Save as PDF" to have that text.',
  "unsafe-link": ({ items, first }: Findings) => {
    const addresses = Array.from(items, (address) =>
      JSON.stringify(shortened(address)),
    );
    return (
      "The PDF has plain text in the place of links it cannot have: " +
      `${list(addresses, LISTED_IN_WARNING)}, first in ${describePlace(first)}. ` +
      'A link needs a whole address that starts with "http:", "https:", "mailto:" or "tel:".'
    );
  },
} as const;

export type WarningKind = keyof typeof WARNING_TEXTS;

/** Collects one export's warnings, so that it gives each kind once. */
export interface Warnings {
  readonly add: FindingsLog<WarningKind>["add"];
  /** A message for each kind met, for the console. */
  readonly messages: () => readonly string[];
}

export function createWarnings(): Warnings {
  const log = createFindingsLog<WarningKind>();
  return {
    add: log.add,
    messages: () =>
      (Object.keys(WARNING_TEXTS) as WarningKind[]).flatMap((kind) => {
        const findings = log.get(kind);
        return findings === undefined
          ? []
          : [`GridKit: ${WARNING_TEXTS[kind](findings)}`];
      }),
  };
}

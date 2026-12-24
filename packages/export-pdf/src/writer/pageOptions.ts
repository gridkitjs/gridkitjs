import { invalidOptionError } from "../errors";
import type { FitToWidth } from "../layout/columnWidths";

/** A length: a number of points, 72 to the inch, or a number with its unit. */
export type PdfLength =
  number | `${number}mm` | `${number}cm` | `${number}in` | `${number}pt`;

/** The space around a page. A side left out is 36 points. */
export interface PdfMargins {
  readonly top?: PdfLength | undefined;
  readonly right?: PdfLength | undefined;
  readonly bottom?: PdfLength | undefined;
  readonly left?: PdfLength | undefined;
}

/** The paper, and how the table fits it. */
export interface PdfPageOptions {
  /** `"A4"` by default. */
  readonly size?:
    | "A3"
    | "A4"
    | "A5"
    | "Letter"
    | "Legal"
    | { readonly width: PdfLength; readonly height: PdfLength }
    | undefined;
  /**
   * Which way the paper is turned. Defaults to `"landscape"` for a table of
   * more than six columns and `"portrait"` for any other, as in print. A
   * size of your own stays as you give it.
   */
  readonly orientation?: "portrait" | "landscape" | undefined;
  /** The space around the page: one length for every side, 36 by default. */
  readonly margin?: PdfLength | PdfMargins | undefined;
  /**
   * What to do with a table too wide for a page. `"auto"`, the default, makes
   * it smaller while its text can still be read, down to 6 points, and splits
   * it across pages past that. `true` always makes it smaller, and `false`
   * always splits it.
   */
  readonly fitToWidth?: boolean | "auto" | undefined;
}

/** A page's size and margins, in points. */
export interface PageBox {
  readonly width: number;
  readonly height: number;
  readonly margin: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
}

export interface PageSetup {
  /** The page for a table. Throws if its margins leave no room on it. */
  readonly pageFor: (columnCount: number) => PageBox;
  readonly fitToWidth: FitToWidth;
}

type Orientation = NonNullable<PdfPageOptions["orientation"]>;

interface Paper {
  readonly width: number;
  readonly height: number;
}

const POINTS_PER_UNIT: ReadonlyMap<string, number> = new Map([
  ["pt", 1],
  ["in", 72],
  ["cm", 72 / 2.54],
  ["mm", 72 / 25.4],
]);

/** Upright, in points. */
const PAPERS: ReadonlyMap<string, Paper> = new Map([
  ["A3", { width: 841.89, height: 1190.55 }],
  ["A4", { width: 595.28, height: 841.89 }],
  ["A5", { width: 419.53, height: 595.28 }],
  ["Letter", { width: 612, height: 792 }],
  ["Legal", { width: 612, height: 1008 }],
]);

const DEFAULT_MARGIN = 36;

/** The longest side ISO 32000-1 annex C asks every reader to handle. */
const LONGEST_SIDE = 14400;

/** Past this many columns, a page is turned on its side by default. */
const PORTRAIT_COLUMNS = 6;

function toPoints(length: PdfLength, option: string): number {
  const [, number, unit = ""] =
    /^([\d.]+)(\D+)$/.exec(
      typeof length === "number" ? `${String(length)}pt` : length,
    ) ?? [];
  const points = Number(number) * (POINTS_PER_UNIT.get(unit) ?? NaN);
  if (Number.isNaN(points)) {
    throw invalidOptionError(
      `${option} is ${JSON.stringify(length)}, which is not a length. ` +
        'Use a number of points from 0, or one with its unit, as in "12mm", "1.2cm", "0.5in" or "36pt".',
    );
  }
  return points;
}

function readMargins(margin: PdfPageOptions["margin"]): PageBox["margin"] {
  if (typeof margin !== "object") {
    const all = toPoints(margin ?? DEFAULT_MARGIN, "page.margin");
    return { top: all, right: all, bottom: all, left: all };
  }
  const side = (name: keyof PdfMargins) =>
    toPoints(margin[name] ?? DEFAULT_MARGIN, `page.margin.${name}`);
  return {
    top: side("top"),
    right: side("right"),
    bottom: side("bottom"),
    left: side("left"),
  };
}

function readSize(size: NonNullable<PdfPageOptions["size"]>): Paper {
  if (typeof size === "string") {
    const paper = PAPERS.get(size);
    if (paper !== undefined) return paper;
    throw invalidOptionError(
      `page.size is ${JSON.stringify(size)}, which is not a size it knows. ` +
        `Use ${Array.from(PAPERS.keys(), (name) => `"${name}"`).join(", ")} or { width, height }.`,
    );
  }
  const side = (name: keyof Paper) => {
    const points = toPoints(size[name], `page.size.${name}`);
    if (points > LONGEST_SIDE) {
      throw invalidOptionError(
        `page.size.${name} is ${inPoints(points)}, and a PDF page is at most ${inPoints(LONGEST_SIDE)} long.`,
      );
    }
    return points;
  };
  return { width: side("width"), height: side("height") };
}

function inPoints(length: number): string {
  return `${String(Math.round(length))}pt`;
}

function checkRoom(before: number, after: number, side: number): void {
  if (before + after < side) return;
  throw invalidOptionError(
    "page.margin leaves no room on the page: " +
      `${inPoints(before)} + ${inPoints(after)} of ${inPoints(side)}.`,
  );
}

function turn({ width, height }: Paper, orientation: Orientation): Paper {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  return orientation === "portrait"
    ? { width: short, height: long }
    : { width: long, height: short };
}

/**
 * Checks the page's options. Whether the margins leave any room may depend on
 * which way the table turns the page, and is then only known with the table.
 */
export function readPageOptions({
  size = "A4",
  orientation,
  margin: margins,
  fitToWidth = "auto",
}: PdfPageOptions = {}): PageSetup {
  const paper = readSize(size);
  const margin = readMargins(margins);

  const boxOf = ({ width, height }: Paper): PageBox => {
    checkRoom(margin.left, margin.right, width);
    checkRoom(margin.top, margin.bottom, height);
    return { width, height, margin };
  };

  if (orientation === undefined && typeof size === "string") {
    return {
      pageFor: (columnCount) =>
        boxOf(
          turn(
            paper,
            columnCount > PORTRAIT_COLUMNS ? "landscape" : "portrait",
          ),
        ),
      fitToWidth,
    };
  }
  const box = boxOf(
    orientation === undefined ? paper : turn(paper, orientation),
  );
  return { pageFor: () => box, fitToWidth };
}

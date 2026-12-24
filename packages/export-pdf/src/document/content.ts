import { encodeUtf8 } from "../platform";
import {
  type ObjectId,
  pdfName,
  pdfNumber,
  type PdfValue,
  roundTo,
} from "./objects";

/** Red, green and blue, each from 0 to 1. */
export type RgbColor = readonly [red: number, green: number, blue: number];

/** A rectangle by its bottom left corner, in points. */
export interface Rectangle {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Line {
  readonly from: readonly [x: number, y: number];
  readonly to: readonly [x: number, y: number];
  readonly width: number;
  readonly color: RgbColor;
}

/** A font as pages refer to it: the document's object, and its name there. */
export interface PageFont {
  readonly id: ObjectId;
  readonly resourceName: string;
}

/** An image as pages refer to it: the document's object, and its name there. */
export interface PageImage {
  readonly id: ObjectId;
  readonly resourceName: string;
}

export interface TextRun {
  readonly font: PageFont;
  /** In points. */
  readonly size: number;
  readonly color: RgbColor;
  /** Where the baseline starts. */
  readonly x: number;
  readonly y: number;
  /** A string in the font's own encoding. */
  readonly text: PdfValue;
  /** Faces the font does not have, drawn with the one it is. */
  readonly imitate?:
    { readonly bold: boolean; readonly italic: boolean } | undefined;
}

/** A part of a page that leads to an address. */
export interface PageLink {
  /** In ASCII. */
  readonly address: string;
  /** What of the page it is: a rectangle for each of its lines. */
  readonly areas: readonly Rectangle[];
}

/** What a finished page's content is and draws with. */
export interface FinishedContent {
  readonly data: Uint8Array;
  readonly fonts: ReadonlySet<PageFont>;
  readonly images: ReadonlySet<PageImage>;
  readonly links: readonly PageLink[];
}

/**
 * The marks on one page, drawn in the order they are asked for, later ones
 * over earlier ones. Points are measured from the page's bottom left corner,
 * upward.
 *
 * Text drawn in a row shares one text object, so a page is smallest with its
 * shapes drawn first and its text after.
 */
export interface PageContent {
  readonly fillRectangle: (rectangle: Rectangle, color: RgbColor) => void;
  readonly strokeLine: (line: Line) => void;
  /** Fills a rectangle with all of an image. */
  readonly drawImage: (image: PageImage, rectangle: Rectangle) => void;
  readonly showText: (run: TextRun) => void;
  /** Runs `draw`, showing only what of it falls inside `rectangle`. */
  readonly clip: (rectangle: Rectangle, draw: () => void) => void;
  /** Makes a link of a part of the page, which draws nothing. */
  readonly addLink: (link: PageLink) => void;
  readonly finish: () => FinishedContent;
}

/**
 * Whether the operators being written are inside a text object, where no
 * shape can be drawn, and if so where its current line starts.
 */
type Mode =
  | { readonly kind: "graphics" }
  | {
      readonly kind: "text";
      readonly x: number;
      readonly y: number;
      readonly slanted: boolean;
    };

/** The graphics state's parameters in effect, set again only on a change. */
interface GraphicsState {
  readonly fill: string;
  readonly stroke: string;
  readonly lineWidth: string;
  readonly font: string;
  readonly renderingMode: string;
}

const COORDINATE_DECIMALS = 2;

/** Enough to tell the 256 levels of a colour channel apart. */
const COLOR_DECIMALS = 3;

/** Text rendering modes of ISO 32000-1 table 106. */
const FILLED = "0 Tr";
const FILLED_AND_STROKED = "2 Tr";

/** How thick the outline that makes text bold is, by the text's size. */
const BOLD_STROKE = 0.03;

/** How far text that is made italic leans to the right: 12 degrees. */
const SLANT = Math.tan((12 * Math.PI) / 180);
const SLANT_DECIMALS = 4;

/** How every page starts (ISO 32000-1 table 52): black, and no font. */
const INITIAL_STATE: GraphicsState = {
  fill: "0 0 0 rg",
  stroke: "0 0 0 RG",
  lineWidth: "1 w",
  font: "",
  renderingMode: FILLED,
};

function operands(values: readonly number[], decimals: number): string {
  return values.map((value) => pdfNumber(value, decimals)).join(" ");
}

function rectanglePath({ x, y, width, height }: Rectangle): string {
  return `${operands([x, y, width, height], COORDINATE_DECIMALS)} re`;
}

export function createPageContent(): PageContent {
  const operators: string[] = [];
  const fonts = new Set<PageFont>();
  const images = new Set<PageImage>();
  const links: PageLink[] = [];
  let mode: Mode = { kind: "graphics" };
  let state = INITIAL_STATE;

  const set = (parameter: keyof GraphicsState, operator: string) => {
    if (state[parameter] === operator) return;
    state = { ...state, [parameter]: operator };
    operators.push(operator);
  };

  const enterGraphics = () => {
    if (mode.kind === "text") operators.push("ET");
    mode = { kind: "graphics" };
  };

  /**
   * Moves the text line's start to a point, opening a text object if there
   * is none. A move is relative to the last start as the file has it, which
   * is rounded, so that rounding does not add up along a page. A slanted
   * line's own axes lean, so a move to or from one gives its place outright.
   */
  const moveText = (x: number, y: number, slanted: boolean) => {
    if (mode.kind === "graphics") operators.push("BT");
    const from = mode.kind === "text" ? mode : { x: 0, y: 0, slanted: false };
    const to = {
      x: roundTo(x, COORDINATE_DECIMALS),
      y: roundTo(y, COORDINATE_DECIMALS),
    };
    if (slanted || from.slanted) {
      const slant = pdfNumber(slanted ? SLANT : 0, SLANT_DECIMALS);
      operators.push(
        `1 0 ${slant} 1 ${operands([to.x, to.y], COORDINATE_DECIMALS)} Tm`,
      );
    } else {
      operators.push(
        `${operands([to.x - from.x, to.y - from.y], COORDINATE_DECIMALS)} Td`,
      );
    }
    mode = { kind: "text", ...to, slanted };
  };

  return {
    fillRectangle: (rectangle, color) => {
      enterGraphics();
      set("fill", `${operands(color, COLOR_DECIMALS)} rg`);
      operators.push(`${rectanglePath(rectangle)} f`);
    },
    strokeLine: ({ from, to, width, color }) => {
      enterGraphics();
      set("stroke", `${operands(color, COLOR_DECIMALS)} RG`);
      set("lineWidth", `${pdfNumber(width)} w`);
      operators.push(
        `${operands(from, COORDINATE_DECIMALS)} m ${operands(to, COORDINATE_DECIMALS)} l S`,
      );
    },
    drawImage: (image, { x, y, width, height }) => {
      images.add(image);
      enterGraphics();
      const matrix = operands([width, 0, 0, height, x, y], COORDINATE_DECIMALS);
      operators.push(`q ${matrix} cm ${pdfName(image.resourceName)} Do Q`);
    },
    showText: ({ font, size, color, x, y, text, imitate }) => {
      fonts.add(font);
      moveText(x, y, imitate?.italic === true);
      set("fill", `${operands(color, COLOR_DECIMALS)} rg`);
      if (imitate?.bold === true) {
        set("renderingMode", FILLED_AND_STROKED);
        set("stroke", `${operands(color, COLOR_DECIMALS)} RG`);
        set("lineWidth", `${pdfNumber(size * BOLD_STROKE)} w`);
      } else {
        set("renderingMode", FILLED);
      }
      set("font", `${pdfName(font.resourceName)} ${pdfNumber(size)} Tf`);
      operators.push(`${text} Tj`);
    },
    clip: (rectangle, draw) => {
      enterGraphics();
      const outside = state;
      operators.push("q", `${rectanglePath(rectangle)} W n`);
      draw();
      enterGraphics();
      operators.push("Q");
      state = outside;
    },
    addLink: (link) => {
      links.push(link);
    },
    finish: () => {
      enterGraphics();
      const data = encodeUtf8(operators.join("\n"));
      return { data, fonts, images, links };
    },
  };
}

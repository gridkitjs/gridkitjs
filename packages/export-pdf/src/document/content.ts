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
}

/** What a finished page's content is and draws with. */
export interface FinishedContent {
  readonly data: Uint8Array;
  readonly fonts: ReadonlySet<PageFont>;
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
  readonly showText: (run: TextRun) => void;
  /** Runs `draw`, showing only what of it falls inside `rectangle`. */
  readonly clip: (rectangle: Rectangle, draw: () => void) => void;
  readonly finish: () => FinishedContent;
}

/**
 * Whether the operators being written are inside a text object, where no
 * shape can be drawn, and if so where its current line starts.
 */
type Mode =
  | { readonly kind: "graphics" }
  | { readonly kind: "text"; readonly x: number; readonly y: number };

/** The graphics state's parameters in effect, set again only on a change. */
interface GraphicsState {
  readonly fill: string;
  readonly stroke: string;
  readonly lineWidth: string;
  readonly font: string;
}

const COORDINATE_DECIMALS = 2;

/** Enough to tell the 256 levels of a colour channel apart. */
const COLOR_DECIMALS = 3;

/** How every page starts (ISO 32000-1 table 52): black, and no font. */
const INITIAL_STATE: GraphicsState = {
  fill: "0 0 0 rg",
  stroke: "0 0 0 RG",
  lineWidth: "1 w",
  font: "",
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
   * is rounded, so that rounding does not add up along a page.
   */
  const moveText = (x: number, y: number) => {
    if (mode.kind === "graphics") operators.push("BT");
    const from = mode.kind === "text" ? mode : { x: 0, y: 0 };
    const to = {
      x: roundTo(x, COORDINATE_DECIMALS),
      y: roundTo(y, COORDINATE_DECIMALS),
    };
    operators.push(
      `${operands([to.x - from.x, to.y - from.y], COORDINATE_DECIMALS)} Td`,
    );
    mode = { kind: "text", ...to };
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
    showText: ({ font, size, color, x, y, text }) => {
      fonts.add(font);
      moveText(x, y);
      set("fill", `${operands(color, COLOR_DECIMALS)} rg`);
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
    finish: () => {
      enterGraphics();
      return { data: encodeUtf8(operators.join("\n")), fonts };
    },
  };
}

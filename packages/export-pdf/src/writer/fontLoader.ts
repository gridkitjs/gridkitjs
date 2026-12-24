import { fontError, type FontOrigin } from "../errors";
import { readTrueTypeFont, type TrueTypeFont } from "../font/trueTypeFont";
import { needsPage } from "../platform";
import {
  addressOf,
  type PdfFileSource,
  readFileSource,
  sourceKey,
} from "./fileSource";

/**
 * The TrueType (`.ttf`) files to draw text with. GridKit ships none: the app
 * supplies them.
 */
export interface PdfFonts {
  readonly regular: PdfFileSource;
  readonly bold?: PdfFileSource | undefined;
  readonly italic?: PdfFileSource | undefined;
  readonly boldItalic?: PdfFileSource | undefined;
}

type FontSlot = keyof PdfFonts;

export interface FontStyle {
  readonly bold: boolean;
  readonly italic: boolean;
}

/** The font to draw a style with. */
export interface LoadedFace {
  readonly font: TrueTypeFont;
  /** What the font is not, and has to be made to look like. */
  readonly imitate: FontStyle;
}

/** Loads a writer's fonts, each when an export first needs it. */
export interface FontLoader {
  readonly load: (style: FontStyle) => Promise<LoadedFace>;
}

const SLOT_STYLES: Readonly<Record<FontSlot, FontStyle>> = {
  regular: { bold: false, italic: false },
  bold: { bold: true, italic: false },
  italic: { bold: false, italic: true },
  boldItalic: { bold: true, italic: true },
};

/**
 * The slots that suit a style better than the regular one, the best first. A
 * slanted bold font looks more like the real one than a thickened italic font
 * does.
 */
function slotsFor({ bold, italic }: FontStyle): readonly FontSlot[] {
  if (bold && italic) return ["boldItalic", "bold", "italic"];
  if (bold) return ["bold"];
  return italic ? ["italic"] : [];
}

function loadError(origin: FontOrigin, slot: FontSlot, cause: unknown) {
  const reason = cause instanceof Error ? cause.message : String(cause);
  const advice =
    origin.url !== undefined && needsPage(origin.url)
      ? " On a server, pass the font's bytes or a function that reads them: " +
        `fonts: { ${slot}: () => readFile("fonts/NotoSans-Regular.ttf") }.`
      : "";
  return fontError(
    "font-load",
    origin,
    `could not be loaded: ${reason.replace(/\.$/, "")}.${advice}`,
    { cause },
  );
}

async function loadFont(
  source: PdfFileSource,
  slot: FontSlot,
): Promise<TrueTypeFont> {
  const origin = { option: `fonts.${slot}`, url: addressOf(source) };
  let bytes: Uint8Array;
  try {
    bytes = await readFileSource(source);
  } catch (error) {
    throw loadError(origin, slot, error);
  }
  return readTrueTypeFont(bytes, origin);
}

/**
 * Keeps every font it has loaded, for all the exports of one writer. Slots
 * with the same source share one font, and exports at the same time one load.
 */
export function createFontLoader(fonts: PdfFonts): FontLoader {
  const loads = new Map<unknown, Promise<TrueTypeFont>>();

  const loadSource = (source: PdfFileSource, slot: FontSlot) => {
    const key = sourceKey(source);
    const known = loads.get(key);
    if (known !== undefined) return known;
    const load = loadFont(source, slot);
    loads.set(key, load);
    // A failure is forgotten, so that the next export tries again.
    load.catch(() => {
      loads.delete(key);
    });
    return load;
  };

  return {
    load: async (style) => {
      const slot =
        slotsFor(style).find((name) => fonts[name] !== undefined) ?? "regular";
      const { bold, italic } = SLOT_STYLES[slot];
      return {
        font: await loadSource(fonts[slot] ?? fonts.regular, slot),
        imitate: { bold: style.bold && !bold, italic: style.italic && !italic },
      };
    },
  };
}

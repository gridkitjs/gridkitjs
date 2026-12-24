import { fontError, type FontOrigin } from "../errors";
import { readTrueTypeFont, type TrueTypeFont } from "../font/trueTypeFont";
import {
  createStopper,
  needsPage,
  type Stopper,
  type StopSignal,
  unlessAborted,
} from "../platform";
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
  /** Rejects with the signal's reason if that aborts first. */
  readonly load: (style: FontStyle, signal: StopSignal) => Promise<LoadedFace>;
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
  signal: StopSignal,
): Promise<TrueTypeFont> {
  const origin = { option: `fonts.${slot}`, url: addressOf(source) };
  let bytes: Uint8Array;
  try {
    bytes = await readFileSource(source, signal);
  } catch (error) {
    throw loadError(origin, slot, error);
  }
  return readTrueTypeFont(bytes, origin);
}

/** A font of a writer. One that failed to load, or was given up, has none. */
type FontLoad =
  | {
      readonly kind: "loading";
      readonly font: Promise<TrueTypeFont>;
      readonly stopper: Stopper;
      /** How many wait for it. It is given up when the last of them leaves. */
      waiting: number;
    }
  | { readonly kind: "loaded"; readonly font: TrueTypeFont };

/**
 * Keeps every font it has loaded, for all the exports of one writer. Slots
 * with the same source share one font, and exports at the same time one load,
 * which a cancelled export leaves to the others.
 */
export function createFontLoader(fonts: PdfFonts): FontLoader {
  const loads = new Map<unknown, FontLoad>();

  const startLoad = (key: unknown, source: PdfFileSource, slot: FontSlot) => {
    const stopper = createStopper();
    const font = loadFont(source, slot, stopper.signal);
    const load: FontLoad = { kind: "loading", font, stopper, waiting: 0 };
    loads.set(key, load);
    font.then(
      (loaded) => {
        if (loads.get(key) === load) {
          loads.set(key, { kind: "loaded", font: loaded });
        }
      },
      // Forgotten, so that the next export tries again.
      () => {
        if (loads.get(key) === load) loads.delete(key);
      },
    );
    return load;
  };

  const loadSource = async (
    source: PdfFileSource,
    slot: FontSlot,
    signal: StopSignal,
  ): Promise<TrueTypeFont> => {
    const key = sourceKey(source);
    const load = loads.get(key) ?? startLoad(key, source, slot);
    if (load.kind === "loaded") return load.font;
    load.waiting += 1;
    try {
      return await unlessAborted(load.font, signal);
    } finally {
      load.waiting -= 1;
      if (load.waiting === 0 && loads.get(key) === load) {
        loads.delete(key);
        load.stopper.stop();
      }
    }
  };

  return {
    load: async (style, signal) => {
      const slot =
        slotsFor(style).find((name) => fonts[name] !== undefined) ?? "regular";
      const { bold, italic } = SLOT_STYLES[slot];
      return {
        font: await loadSource(fonts[slot] ?? fonts.regular, slot, signal),
        imitate: { bold: style.bold && !bold, italic: style.italic && !italic },
      };
    },
  };
}

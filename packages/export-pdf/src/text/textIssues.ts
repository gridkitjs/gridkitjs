import {
  createFindingsLog,
  fontRequiredError,
  missingGlyphError,
  type TextPlace,
  unsupportedTextError,
  type Warnings,
} from "../errors";

export interface TextPolicy {
  /** Whether the app supplied a font, or the built-in ones draw the text. */
  readonly hasSuppliedFont: boolean;
  /** What to do about characters the font lacks. */
  readonly missingGlyphs: "warn" | "error";
  /** What to do about text in a script that cannot be laid out. */
  readonly unsupportedText: "error" | "replace";
}

/** What one export does about text it cannot draw as it is. */
export interface TextIssues {
  /** Notes a character the font lacks. */
  readonly missing: (character: string, place: TextPlace) => void;
  /** Notes text that has to be replaced, or throws if the export refuses it. */
  readonly unsupported: (script: string, place: TextPlace) => void;
  /**
   * Throws if the export cannot go on without the characters noted. Call it
   * when all the text there is so far is prepared, and not before: the error
   * lists every character the app's next font has to have.
   */
  readonly check: () => void;
}

/**
 * Letters, marks, digits and currency signs. Text means something else
 * without them, so none is drawn as a question mark for want of a font.
 */
const ESSENTIAL = /[\p{L}\p{M}\p{N}\p{Sc}]/u;

export function createTextIssues(
  { hasSuppliedFont, missingGlyphs, unsupportedText }: TextPolicy,
  warnings: Warnings,
): TextIssues {
  const refused = createFindingsLog<"font-required" | "missing-glyph">();

  return {
    missing: (character, place) => {
      if (!hasSuppliedFont && ESSENTIAL.test(character)) {
        refused.add("font-required", character, place);
      } else if (missingGlyphs === "error") {
        refused.add("missing-glyph", character, place);
      } else {
        warnings.add("missing-glyph", character, place);
      }
    },
    unsupported: (script, place) => {
      if (unsupportedText === "error")
        throw unsupportedTextError(script, place);
      warnings.add("unsupported-text", script, place);
    },
    check: () => {
      const needsFont = refused.get("font-required");
      if (needsFont !== undefined) throw fontRequiredError(needsFont);
      const missing = refused.get("missing-glyph");
      if (missing !== undefined) throw missingGlyphError(missing);
    },
  };
}

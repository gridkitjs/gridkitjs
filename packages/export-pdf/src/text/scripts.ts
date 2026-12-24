import { graphemesOf } from "./graphemes";
import { REPLACEMENT_CHARACTER } from "./cleanText";

/**
 * Anything outside the scripts that are drawn right one character after
 * another, from left to right. A list of those, not of the others, so that a
 * script nobody thought of is refused rather than drawn wrong. Symbols of an
 * app's own and pictures newer than the runtime belong to no script.
 */
const UNSUPPORTED = new RegExp(
  `[^${[
    "Latin",
    "Cyrillic",
    "Greek",
    "Armenian",
    "Georgian",
    "Han",
    "Hiragana",
    "Katakana",
    "Bopomofo",
    "Hangul",
    "Ethiopic",
    "Cherokee",
    "Canadian_Aboriginal",
    "Common",
    "Inherited",
  ]
    .map((script) => `\\p{Script=${script}}`)
    .join("")}\\p{Private_Use}\\p{Extended_Pictographic}]`,
  "u",
);

/** The unsupported scripts a message can name, by their names in Unicode. */
const SCRIPT_NAMES: Readonly<Record<string, string>> = {
  Arabic: "Arabic",
  Hebrew: "Hebrew",
  Syriac: "Syriac",
  Thaana: "Thaana",
  Nko: "N'Ko",
  Devanagari: "Devanagari",
  Bengali: "Bengali",
  Gurmukhi: "Gurmukhi",
  Gujarati: "Gujarati",
  Oriya: "Odia",
  Tamil: "Tamil",
  Telugu: "Telugu",
  Kannada: "Kannada",
  Malayalam: "Malayalam",
  Sinhala: "Sinhala",
  Thai: "Thai",
  Lao: "Lao",
  Khmer: "Khmer",
  Myanmar: "Myanmar",
  Tibetan: "Tibetan",
  Mongolian: "Mongolian",
};

function scriptNameOf(character: string): string {
  const script = Object.keys(SCRIPT_NAMES).find((name) =>
    new RegExp(`\\p{Script=${name}}`, "u").test(character),
  );
  const named = script === undefined ? undefined : SCRIPT_NAMES[script];
  if (named !== undefined) return named;
  const codePoint = character.codePointAt(0) ?? 0;
  return `unrecognised (U+${codePoint.toString(16).toUpperCase().padStart(4, "0")})`;
}

/**
 * The script of the first character that needs shaping or runs from right to
 * left, neither of which is done here. `undefined` if there is none.
 */
export function unsupportedScript(text: string): string | undefined {
  const [character] = UNSUPPORTED.exec(text) ?? [];
  return character === undefined ? undefined : scriptNameOf(character);
}

/** `text` with one replacement character for each cluster it cannot lay out. */
export function replaceUnsupported(text: string): string {
  return graphemesOf(text)
    .map((grapheme) =>
      UNSUPPORTED.test(grapheme) ? REPLACEMENT_CHARACTER : grapheme,
    )
    .join("");
}

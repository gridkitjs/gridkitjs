/**
 * Checks the build kept the theme: Tailwind resolved
 * `@gridkitjs/theme-tailwind/styles.css` from the installed package, with
 * the `forms.css` it imports, and emitted their rules, the lookup's among
 * them, and a preset through the package's `presets/*` export.
 *
 * Also checks the forms bundle tree-shakes: the app draws a text input and
 * a checkbox, so the components it never imports, the calendar and the
 * duration input, must not reach its JavaScript.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const assets = path.join(import.meta.dirname, "dist", "assets");

/** @param {string} extension */
function readAssets(extension) {
  return readdirSync(assets)
    .filter((file) => file.endsWith(extension))
    .map((file) => readFileSync(path.join(assets, file), "utf8"))
    .join("\n");
}

const css = readAssets(".css");
const js = readAssets(".js");

/** @type {[string, boolean][]} */
const checks = [
  ["a .gridkit-data-grid rule in the CSS", css.includes(".gridkit-data-grid")],
  [
    "a .gridkit-forms-field rule in the CSS",
    css.includes(".gridkit-forms-field"),
  ],
  [
    "a .gridkit-forms-lookup rule in the CSS",
    css.includes(".gridkit-forms-lookup"),
  ],
  [
    "the spreadsheet preset in the CSS",
    /--gridkit-font-variant-numeric:\s*tabular-nums/.test(css),
  ],
  ["the text input in the JavaScript", js.includes("gridkit-forms-text-input")],
  ["the lookup in the JavaScript", js.includes("gridkit-forms-lookup")],
  ["no calendar in the JavaScript", !js.includes("gridkit-forms-calendar")],
  [
    "no duration input in the JavaScript",
    !js.includes("gridkit-forms-duration-input"),
  ],
];

for (const [what, passed] of checks) {
  if (!passed) {
    console.error(`The build lacks ${what}.`);
    process.exitCode = 1;
  }
}

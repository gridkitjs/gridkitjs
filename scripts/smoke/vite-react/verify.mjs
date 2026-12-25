/**
 * Checks the build kept the theme: Tailwind resolved
 * `@gridkitjs/theme-tailwind/styles.css` from the installed package, with
 * the `forms.css` it imports, and emitted their rules, the lookup's among
 * them, and a preset through the package's `presets/*` export.
 *
 * Also checks the forms bundle tree-shakes and splits: the app draws a text
 * input and a checkbox, so the duration input, which nothing imports, must
 * not reach its JavaScript, and the calendar, which only the grid's filter
 * menu loads, on demand, must reach none of the JavaScript the page loads
 * first (the scripts `index.html` names) but a chunk of its own. The PDF
 * writer has to be in the JavaScript, and no font file in the build.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dist = path.join(import.meta.dirname, "dist");
const assets = path.join(dist, "assets");

/** @param {(file: string) => boolean} keep */
function readAssets(keep) {
  return readdirSync(assets)
    .filter(keep)
    .map((file) => readFileSync(path.join(assets, file), "utf8"))
    .join("\n");
}

/** The scripts the page loads first: its entry and what it preloads. */
const firstLoaded = new Set(
  [
    ...readFileSync(path.join(dist, "index.html"), "utf8").matchAll(
      /(?:src|href)="\/assets\/([^"]+\.js)"/g,
    ),
  ].map(([, file]) => file),
);

const css = readAssets((file) => file.endsWith(".css"));
const js = readAssets((file) => file.endsWith(".js"));
const firstJs = readAssets((file) => firstLoaded.has(file));
const laterJs = readAssets(
  (file) => file.endsWith(".js") && !firstLoaded.has(file),
);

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
  [
    "the text input in the JavaScript loaded first",
    firstJs.includes("gridkit-forms-text-input"),
  ],
  [
    "the lookup in the JavaScript loaded first",
    firstJs.includes("gridkit-forms-lookup"),
  ],
  [
    "no calendar in the JavaScript loaded first",
    !firstJs.includes("gridkit-forms-calendar"),
  ],
  [
    "the calendar in a chunk loaded on demand",
    laterJs.includes("gridkit-forms-calendar"),
  ],
  [
    "no duration input in the JavaScript",
    !js.includes("gridkit-forms-duration-input"),
  ],
  ["the PDF writer in the JavaScript", js.includes("application/pdf")],
  [
    "no font file",
    !readdirSync(assets).some((file) => /\.(ttf|otf|woff2?)$/.test(file)),
  ],
];

for (const [what, passed] of checks) {
  if (!passed) {
    console.error(`The build lacks ${what}.`);
    process.exitCode = 1;
  }
}

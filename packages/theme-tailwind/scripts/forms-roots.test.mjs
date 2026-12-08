/**
 * Keeps the grid's rules on a forms input's root from losing to the forms
 * stylesheet. The grid draws some of its inputs with `@gridkitjs/forms`
 * components and hands their root a class of its own through `className`
 * (`.gridkit-filter-menu-value`). The forms rules on that root have one
 * class, and `forms.css` may load after `styles.css`, when an app imports it
 * again beside the grid's. So every selector in `styles.css` that names one
 * of those grid classes needs at least two classes
 * (`.gridkit-filter-menu .gridkit-filter-menu-value`), which win whatever the
 * order.
 *
 * The classes are read from `react`'s source: each one written in the
 * `className` of a component imported from `@gridkitjs/forms`.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { parseCss, selectorList } from "./css.mjs";

/** @import { CssBlock } from "./css.mjs" */

const REACT_SRC = path.resolve(import.meta.dirname, "..", "..", "react", "src");
const STYLES = path.resolve(import.meta.dirname, "..", "src", "styles.css");
const SOURCE_FILE = /\.tsx$/;
const TEST_FILE = /\.(?:test|spec)\.tsx$/;
const FORMS_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@gridkitjs\/forms["']/g;
const GRID_CLASS = /(?<![\w-])gridkit-(?!forms-)[\w-]+/g;
const CLASS_SELECTOR = /\.[A-Za-z_][\w-]*/g;

/**
 * The components `code` imports from `@gridkitjs/forms`, by the names it
 * uses for them.
 *
 * @param {string} code
 * @returns {string[]}
 */
export function formsComponents(code) {
  return [...code.matchAll(FORMS_IMPORT)].flatMap(([, names = ""]) =>
    names
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name !== "" && !name.startsWith("type "))
      .map((name) => name.split(/\s+as\s+/).at(-1) ?? name)
      .filter((name) => /^[A-Z]/.test(name)),
  );
}

/**
 * The text from `start` up to the `>` that ends a JSX opening tag, or the
 * `end` of a `{…}` or `"…"` value, skipping braces and strings inside.
 *
 * @param {string} code
 * @param {number} start
 * @param {(char: string) => boolean} isEnd Whether a character outside any
 *   braces or string ends the text.
 * @returns {string}
 */
function scanTo(code, start, isEnd) {
  let depth = 0;
  for (let i = start; i < code.length; i++) {
    const char = code.charAt(i);
    if (char === '"' || char === "'" || char === "`") {
      const close = code.indexOf(char, i + 1);
      i = close === -1 ? code.length : close;
    } else if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0 && isEnd("}")) {
        return code.slice(start, i + 1);
      }
    } else if (depth === 0 && isEnd(char)) {
      return code.slice(start, i + 1);
    }
  }
  return code.slice(start);
}

/**
 * The grid classes in the `className` of each opening tag of `component`
 * in `code`, leaving out classes on elements its other props draw.
 *
 * @param {string} code
 * @param {string} component
 * @returns {string[]}
 */
export function rootClasses(code, component) {
  const opening = new RegExp(`<${component}(?![\\w.])`, "g");
  return [...code.matchAll(opening)].flatMap((match) => {
    const tag = scanTo(code, match.index, (char) => char === ">");
    let depth = 0;
    for (let i = 0; i < tag.length; i++) {
      const char = tag.charAt(i);
      if (char === "{") {
        depth++;
      } else if (char === "}") {
        depth--;
      } else if (depth === 0 && tag.startsWith("className=", i)) {
        const start = i + "className=".length;
        const value = tag.startsWith('"', start)
          ? tag.slice(start, tag.indexOf('"', start + 1) + 1)
          : scanTo(tag, start, (end) => end === "}");
        return value.match(GRID_CLASS) ?? [];
      }
    }
    return [];
  });
}

/**
 * Every selector in a block and the blocks nested in it, at-rules' own
 * preludes left out.
 *
 * @param {CssBlock} block
 * @returns {string[]}
 */
function allSelectors(block) {
  return block.blocks.flatMap((child) => [
    ...(child.prelude.startsWith("@") ? [] : selectorList(child.prelude)),
    ...allSelectors(child),
  ]);
}

/**
 * The selectors in `sheet` that name one of `classes` with fewer than two
 * classes in all.
 *
 * @param {CssBlock} sheet
 * @param {Set<string>} classes
 * @returns {string[]}
 */
export function oneClassSelectors(sheet, classes) {
  return allSelectors(sheet).filter((selector) => {
    const named = selector.match(CLASS_SELECTOR) ?? [];
    return named.some((name) => classes.has(name.slice(1))) && named.length < 2;
  });
}

describe("reading the grid classes on forms roots", () => {
  test("finds the components imported from @gridkitjs/forms", () => {
    const code = [
      'import { FormsScope } from "@gridkitjs/forms/renderer";',
      "import {",
      "  Select,",
      "  SearchInput as Search,",
      "  type SelectOption,",
      "  useFormSettings,",
      '} from "@gridkitjs/forms";',
    ].join("\n");
    assert.deepEqual(formsComponents(code), ["Select", "Search"]);
  });

  test("reads the className of the root alone", () => {
    const code = [
      "<ListBox",
      '  className="gridkit-filter-menu-checklist"',
      "  renderOption={(option) => (",
      '    <span className="gridkit-filter-menu-option-label">{option.label}</span>',
      "  )}",
      "/>",
      "<Select className={classNames(",
      '  "gridkit-filter-menu-value gridkit-forms-wide",',
      '  invalid && "is-invalid",',
      ")} />",
      '<SelectOption className="gridkit-other" />',
    ].join("\n");
    assert.deepEqual(rootClasses(code, "ListBox"), [
      "gridkit-filter-menu-checklist",
    ]);
    assert.deepEqual(rootClasses(code, "Select"), [
      "gridkit-filter-menu-value",
    ]);
  });

  test("finds a one-class selector naming a root's class", () => {
    const sheet = parseCss(
      [
        ".gridkit-filter-menu-value { width: 100%; }",
        ".gridkit-filter-menu .gridkit-filter-menu-value { flex: 1; }",
        ".gridkit-filter-menu-values { gap: 0; }",
        "@media print { .gridkit-filter-menu-value, .gridkit-x { color: red; } }",
      ].join("\n"),
    );
    assert.deepEqual(
      oneClassSelectors(sheet, new Set(["gridkit-filter-menu-value"])),
      [".gridkit-filter-menu-value", ".gridkit-filter-menu-value"],
    );
  });
});

describe("styles.css", () => {
  const classes = new Set(
    readdirSync(REACT_SRC, { recursive: true, encoding: "utf8" })
      .filter((file) => SOURCE_FILE.test(file) && !TEST_FILE.test(file))
      .flatMap((file) => {
        const code = readFileSync(path.join(REACT_SRC, file), "utf8");
        return formsComponents(code).flatMap((component) =>
          rootClasses(code, component),
        );
      }),
  );

  test("styles a forms root's grid class through two classes", () => {
    assert.deepEqual(
      oneClassSelectors(parseCss(readFileSync(STYLES, "utf8")), classes),
      [],
    );
  });
});

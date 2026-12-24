import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

// The packages that make up the grid. No forms package may import one.
const GRID_PACKAGES = [
  "@gridkitjs/core",
  "@gridkitjs/dom",
  "@gridkitjs/react",
  "@gridkitjs/export-xlsx",
  "@gridkitjs/export-pdf",
];

// The form-library adapters, built on the forms. No other package imports one.
const FORMS_ADAPTERS = [
  "@gridkitjs/forms-react-hook-form",
  "@gridkitjs/forms-tanstack-form",
];

/** Import patterns matching each package and every subpath of it. */
const banned = (names) => names.flatMap((name) => [name, `${name}/*`]);

/**
 * The block of one form-library adapter: it reaches every forms input and
 * type through @gridkitjs/forms alone, never the grid, and binds its own
 * library, never another adapter's library or package.
 */
const adapterBlock = ({ folder, library, otherLibraries }) => ({
  files: [`packages/${folder}/**`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: banned([
              ...GRID_PACKAGES,
              "@gridkitjs/forms-lookup",
              "@gridkitjs/forms-core",
              "@gridkitjs/forms-dom",
            ]),
            message: `${folder} builds on @gridkitjs/forms alone, see AGENTS.md`,
          },
          {
            group: [
              ...otherLibraries,
              ...banned(
                FORMS_ADAPTERS.filter(
                  (adapter) => adapter !== `@gridkitjs/${folder}`,
                ),
              ),
            ],
            message: `${folder} binds ${library} only, see AGENTS.md`,
          },
        ],
      },
    ],
  },
});

/**
 * One layer of the PDF writer's source, which may import only the paths
 * `allowed` matches, each a regular expression for a whole path. Naming what
 * is allowed also keeps third-party code out.
 */
const pdfLayerBlock = ({ files, allowed }) => ({
  files: files.map((file) => `packages/export-pdf/src/${file}`),
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: `^(?!(?:${allowed.join("|")})$)`,
            message:
              "this layer of export-pdf may not import it, see its AGENTS.md; no layer imports third-party code",
          },
        ],
      },
    ],
  },
});

export default tseslint.config(
  {
    // Generated output, plus config files that sit outside any tsconfig
    // project and so cannot be type-checked by the rules below. The smoke
    // fixtures resolve their imports only once installed into a temp copy,
    // where their own builds type-check them.
    ignores: [
      "**/dist/**",
      "**/coverage/**",
      ".history/**",
      "**/*.config.{js,mjs,cjs,ts}",
      "**/playwright/.cache/**",
      "scripts/smoke/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    // Hooks only exist in the React packages and the apps that consume them.
    ...reactHooks.configs.flat.recommended,
    files: [
      "packages/react/**",
      "packages/forms/**",
      "packages/forms-lookup/**",
      "packages/forms-*-form/**",
      "apps/**",
    ],
  },
  {
    // Core has to stay reusable from any renderer, so it must not reach for
    // one, nor for the browser behaviours; the tsconfig's DOM-free `lib`
    // covers the browser half of the rule.
    files: ["packages/core/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                "@gridkitjs/react",
                "@gridkitjs/dom",
                "@gridkitjs/forms-dom",
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message: "core is framework- and DOM-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The behaviours are shared by every renderer, so they may use the DOM
    // but no framework.
    files: ["packages/dom/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                "@gridkitjs/react",
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message: "dom is framework-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The xlsx writer runs wherever core does, a Node script included, so
    // it is held to core's rule; its tsconfig's `lib` is DOM-free too.
    files: ["packages/export-xlsx/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                "@gridkitjs/react",
                "@gridkitjs/dom",
                "@gridkitjs/forms-dom",
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message: "export-xlsx is framework- and DOM-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The pdf writer is held to core's rule too. Its source is narrowed
    // further by the layer blocks below; this one covers the rest.
    files: ["packages/export-pdf/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                "@gridkitjs/react",
                "@gridkitjs/dom",
                "@gridkitjs/forms-dom",
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message: "export-pdf is framework- and DOM-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  pdfLayerBlock({
    files: ["*.ts"],
    allowed: ["\\./.+", "@gridkitjs/core", "vitest"],
  }),
  pdfLayerBlock({ files: ["platform.ts", "errors.ts"], allowed: [] }),
  pdfLayerBlock({
    files: ["document/**"],
    allowed: ["\\./.+", "\\.\\./(?:platform|errors)", "vitest"],
  }),
  pdfLayerBlock({
    files: ["font/**"],
    allowed: ["\\./.+", "\\.\\./errors", "vitest"],
  }),
  pdfLayerBlock({
    files: ["image/**"],
    allowed: [
      "\\./.+",
      "\\.\\./(?:platform|errors)",
      "\\.\\./document/images",
      "vitest",
    ],
  }),
  pdfLayerBlock({
    files: ["text/**"],
    allowed: ["\\./.+", "\\.\\./errors", "\\.\\./font/.+", "vitest"],
  }),
  pdfLayerBlock({
    files: ["layout/**"],
    allowed: ["\\./.+", "\\.\\./errors", "@gridkitjs/core", "vitest"],
  }),
  pdfLayerBlock({
    files: ["writer/**"],
    allowed: [
      "\\./.+",
      "\\.\\./(?:platform|errors)",
      "\\.\\./(?:document|font|image|text|layout)/.+",
      "@gridkitjs/core",
      "vitest",
    ],
  }),
  {
    // forms-core runs anywhere a field can be driven from: no DOM (its
    // tsconfig's `lib`), no framework, and nothing from the workspace.
    files: ["packages/forms-core/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                ...GRID_PACKAGES,
                "@gridkitjs/forms-dom",
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message:
                "forms-core is framework-, DOM- and grid-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The forms behaviours are shared by every forms renderer, so they may
    // use the DOM but no framework, and never reach into the grid.
    files: ["packages/forms-dom/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "react",
                "react-dom",
                ...GRID_PACKAGES,
                "@gridkitjs/forms",
                "@gridkitjs/forms-lookup",
                ...FORMS_ADAPTERS,
              ]),
              message: "forms-dom is framework- and grid-free, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The forms work without the grid, so the React forms never import it.
    files: ["packages/forms/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned(GRID_PACKAGES),
              message: "forms never imports the grid, see AGENTS.md",
            },
            {
              group: banned(["@gridkitjs/forms-lookup", ...FORMS_ADAPTERS]),
              message:
                "forms-lookup and the form-library adapters build on forms, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The lookup package is the one forms package that uses the grid, and
    // only through the React grid's public API.
    files: ["packages/forms-lookup/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned([
                "@gridkitjs/core",
                "@gridkitjs/dom",
                "@gridkitjs/export-xlsx",
                "@gridkitjs/export-pdf",
              ]),
              message:
                "forms-lookup uses the grid only through @gridkitjs/react, see AGENTS.md",
            },
            {
              group: banned(FORMS_ADAPTERS),
              message:
                "forms-lookup never imports a form-library adapter, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // The grid never depends on the forms lookup built on it, nor on the
    // form-library adapters.
    files: ["packages/react/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned(["@gridkitjs/forms-lookup", ...FORMS_ADAPTERS]),
              message:
                "react never imports forms-lookup or an adapter, see AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  adapterBlock({
    folder: "forms-react-hook-form",
    library: "react-hook-form",
    otherLibraries: ["@tanstack/*"],
  }),
  adapterBlock({
    folder: "forms-tanstack-form",
    library: "TanStack Form",
    otherLibraries: [...banned(["react-hook-form"]), "@hookform/*"],
  }),
  {
    // The playground's forms page shows the forms work without the grid.
    files: ["apps/playground/src/forms/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: banned(GRID_PACKAGES),
              message:
                "the forms page never imports the grid, see apps/playground/AGENTS.md",
            },
          ],
        },
      ],
    },
  },
  {
    // `attachChecklist` is deprecated but stays exported, from forms-dom and
    // through dom's re-export, until the grid's next major, and its harness
    // keeps testing it until then.
    files: [
      "packages/forms-dom/src/**",
      "packages/dom/src/**",
      "apps/playground/tests-ct/support/ChecklistHarness.tsx",
    ],
    rules: {
      "@typescript-eslint/no-deprecated": [
        "error",
        {
          allow: [
            {
              from: "file",
              name: [
                "attachChecklist",
                "AttachedChecklist",
                "ChecklistOptions",
              ],
            },
          ],
        },
      ],
    },
  },
  {
    // `resolveColumnLabel` and `ResolvedColumn.label` are deprecated for
    // `resolveColumnHeader` and `header` but stay exported through 1.x, so the
    // entry still exports the one and these tests check both still give what
    // their replacements give.
    files: [
      "packages/core/src/index.ts",
      "packages/core/src/util/grid.test.ts",
      "packages/core/src/util/sizing.test.ts",
    ],
    rules: {
      "@typescript-eslint/no-deprecated": [
        "error",
        {
          allow: [{ from: "file", name: ["resolveColumnLabel", "label"] }],
        },
      ],
    },
  },
  {
    languageOptions: {
      parserOptions: {
        // Resolves each file to its nearest tsconfig, which is what makes the
        // type-aware rules work across every package in the workspace.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
);

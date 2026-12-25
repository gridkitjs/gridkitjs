<p align="center">
  <img src="assets/gridkit-header.svg" alt="GridKit" width="50%">
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/@gridkitjs/core"><img src="https://img.shields.io/npm/v/%40gridkitjs%2Fcore?label=Core&logo=npm" alt="Core"></a>&nbsp;
  <a href="https://www.npmjs.com/package/@gridkitjs/react"><img src="https://img.shields.io/npm/v/%40gridkitjs%2Freact?label=React&logo=npm" alt="React"></a>&nbsp;
  <a href="https://www.npmjs.com/package/@gridkitjs/theme-tailwind"><img src="https://img.shields.io/npm/v/%40gridkitjs%2Ftheme-tailwind?label=Tailwind%20Theme&logo=npm" alt="Tailwind Theme"></a>&nbsp;
  <a href="https://gridkitjs.com"><img src="https://img.shields.io/badge/docs-gridkitjs.com-blue" alt="Docs"></a>
</p>

---

# GridKit

Headless data-grid toolkit. pnpm monorepo, ESM-only, TypeScript 6.

Grid logic lives in `@gridkitjs/core` as plain TypeScript, so it is testable
without a DOM and reusable from a future Vue/Svelte adapter, and the browser
behaviours a renderer attaches live in `@gridkitjs/dom`, free of any framework.
`@gridkitjs/react` binds both to React components.

## Documentation

Guides and full API reference live at **[gridkitjs.com](https://gridkitjs.com)**:

- [Core](https://gridkitjs.com/en/docs/core/overview) — column inference, resizing, ordering, selection
- [DOM](https://gridkitjs.com/en/docs/dom/overview) — browser behaviours, for writing a renderer
- [React](https://gridkitjs.com/en/docs/react/overview) — components, props, events
- [Theme (Tailwind)](https://gridkitjs.com/en/docs/theme-tailwind/overview) — palette tokens, dark mode
- [Theme (plain CSS)](https://gridkitjs.com/en/docs/theme-css/overview) — the same theme without Tailwind
- [Excel export](https://gridkitjs.com/en/docs/export-xlsx/overview) — the optional xlsx writer
- [PDF export](https://gridkitjs.com/en/docs/export-pdf/overview) — the optional PDF writer; your app supplies the font for text beyond Western European Latin
- [Forms](https://gridkitjs.com/en/docs/forms/overview) — React form inputs and form structure, styled to match the grid
- [Forms lookup](https://gridkitjs.com/en/docs/forms-lookup/overview) — the lookup input: a typed code resolved to a record, with a grid to pick from
- [Forms with react-hook-form](https://gridkitjs.com/en/docs/forms-react-hook-form/overview) and [with TanStack Form](https://gridkitjs.com/en/docs/forms-tanstack-form/overview) — the adapters that bind the forms inputs to a form library
- [Forms core](https://gridkitjs.com/en/docs/forms-core/overview) and [Forms DOM](https://gridkitjs.com/en/docs/forms-dom/overview) — the logic and browser behaviours under the forms, for writing a renderer

[Stability](https://gridkitjs.com/en/docs/react/stability) says what a release
may change and lists the [supported React, Node, Tailwind and browser
versions](https://gridkitjs.com/en/docs/react/stability#supported-environments).
[Upgrading](https://gridkitjs.com/en/docs/react/upgrading) lists the changes to
make when you move to the latest release.

The `.mdx` sources live in this repo under each package's `docs/` folder, but
this repo has no docs build — they're only rendered by the separate
`gridkit-website` repo.

## Packages

| Package                            | What it is                                                                                                | Docs                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `@gridkitjs/core`                  | Framework-agnostic grid logic — column resolution, alignment, sizing.                                     | [docs](https://gridkitjs.com/en/docs/core/overview)                  |
| `@gridkitjs/dom`                   | Framework-free browser behaviours — gestures, focus, observers, overlays. For renderers.                  | [docs](https://gridkitjs.com/en/docs/dom/overview)                   |
| `@gridkitjs/react`                 | React components consuming `core`, `dom` and `forms`, rendering semantic class names.                     | [docs](https://gridkitjs.com/en/docs/react/overview)                 |
| `@gridkitjs/theme-tailwind`        | Tailwind theme layer — palette tokens, dark mode, grid styles.                                            | [docs](https://gridkitjs.com/en/docs/theme-tailwind/overview)        |
| `@gridkitjs/export-xlsx`           | Excel export writer — typed cells, frozen header, column widths, groups and totals.                       | [docs](https://gridkitjs.com/en/docs/export-xlsx/overview)           |
| `@gridkitjs/export-pdf`            | PDF export writer with no third-party code — selectable text, groups, totals, styles, links and images.   | [docs](https://gridkitjs.com/en/docs/export-pdf/overview)            |
| `@gridkitjs/theme-css`             | The same stylesheet as plain CSS, for consumers not using Tailwind.                                       | [docs](https://gridkitjs.com/en/docs/theme-css/overview)             |
| `@gridkitjs/forms`                 | React form inputs and form structure, styled by `forms.css`. Needs no grid; draws the grid's own inputs.  | [docs](https://gridkitjs.com/en/docs/forms/overview)                 |
| `@gridkitjs/forms-lookup`          | The lookup input — a typed code resolved to a record, with suggestions and a grid to pick from.           | [docs](https://gridkitjs.com/en/docs/forms-lookup/overview)          |
| `@gridkitjs/forms-react-hook-form` | Binds the forms inputs to react-hook-form — value, errors, focus, and warnings that never block a submit. | [docs](https://gridkitjs.com/en/docs/forms-react-hook-form/overview) |
| `@gridkitjs/forms-tanstack-form`   | Binds the forms inputs to TanStack Form — value, errors, focus, and warnings that never block a submit.   | [docs](https://gridkitjs.com/en/docs/forms-tanstack-form/overview)   |
| `@gridkitjs/forms-core`            | Framework-free form-input logic — values, events, parsing, validation, messages.                          | [docs](https://gridkitjs.com/en/docs/forms-core/overview)            |
| `@gridkitjs/forms-dom`             | Framework-free browser behaviours for form inputs — typing, toggles, popups, focus.                       | [docs](https://gridkitjs.com/en/docs/forms-dom/overview)             |

`apps/playground` is a Vite app used to develop against. Private, never published.

## Installation

```bash
npm install @gridkitjs/core @gridkitjs/react

# Tailwind consumers additionally:
npm install @gridkitjs/theme-tailwind

# Or, without Tailwind:
npm install @gridkitjs/theme-css

# Excel export, optionally:
npm install @gridkitjs/export-xlsx

# PDF export, optionally. GridKit ships no font: beyond Western European Latin
# (Croatian, Polish, Cyrillic, Greek and so on), your app supplies a .ttf file:
npm install @gridkitjs/export-pdf

# Form inputs, with either theme. The grid brings them; list them yourself
# to import from them, at the range @gridkitjs/react depends on:
npm install @gridkitjs/forms

# The lookup input, beside the forms and the grid:
npm install @gridkitjs/forms-lookup

# The forms bound to a form library, with that library:
npm install @gridkitjs/forms-react-hook-form react-hook-form
npm install @gridkitjs/forms-tanstack-form @tanstack/react-form
```

## Usage

```tsx
import { defineColumnsFromRows } from "@gridkitjs/core";
import { DataGrid, type ColumnDefinition } from "@gridkitjs/react";

const rows = [
  { Id: 1, Application: { Id: 9, Name: "Portal" }, Cost: 1250.5 },
  { Id: 2, Application: { Id: 4, Name: "Admin" }, Cost: 87.25 },
];

type Row = (typeof rows)[number];

const columns: readonly ColumnDefinition<Row>[] = [
  ...defineColumnsFromRows(rows),
  {
    field: "Cost",
    id: "Cost.currency",
    type: "currency",
    label: "Cost",
  },
];

<DataGrid
  dataSource={rows}
  columns={columns}
  getRowId={(row) => String(row.Id)}
  label="Application costs"
  resizableColumns
  resizeMode="fit"
  selectable={{ rows: "multiple", cells: "single" }}
  onRowSelectionChange={({ selected }) => persist(selected)}
/>;
```

Columns can be inferred from the data with `defineColumnsFromRows`, or declared
outright — a column's `type` drives its default alignment. With
`resizableColumns`, a column edge can be dragged to resize or double-clicked to
fit its content. `resizeMode="fit"` keeps columns filling the grid; `"fixed"`
lets each keep its own width. A column's `pinned: "start"` or `pinned: "end"`
keeps it at that edge of the grid while the other columns scroll sideways, and
the header's context menu pins and unpins columns at run time.

### Selection

`selectable` says which parts of the grid the user may select and how many of
each — `false`, `"single"` or `"multiple"` per member, and off by default since
selection claims the click. Cells take `false | "single"`: a cell addresses one
value, so there is no range to take.

Click replaces, Ctrl-click toggles, Shift-click takes a range. Thirteen
callbacks report it, each carrying the resolved row, column or cell value rather
than a bare id: `onRowSelect` / `onRowsSelect` / `onRowDeselect` /
`onRowsDeselect` / `onRowSelectionChange`, the same five for columns, and
`onCellSelect` / `onCellDeselect` / `onCellSelectionChange`.

Give `getRowId` alongside it for data that sorts, filters or pages. Without one
a row is identified by its position, so a re-sort would leave the same positions
selected under different rows.

### Accessibility

The grid is an ARIA grid: one tab stop, with the arrow keys, Home, End,
`Ctrl+Home`, `Ctrl+End` and the page keys moving cell to cell within it. Rows
and cells report `aria-selected`, and reorders, resizes and bulk selections are
announced through a live region.

| Keys                               | What they do                    |
| ---------------------------------- | ------------------------------- |
| Arrows, Home, End, PageUp/PageDown | Move the focused cell           |
| `Ctrl+Home` / `Ctrl+End`           | First and last cell of the grid |
| Space / Enter                      | Toggle or replace the selection |
| Enter / F2 on an editable cell     | Edit the cell                   |
| `Ctrl+A` / Escape                  | Select every row / clear        |
| `Ctrl+Arrow` on a header           | Reorder the column              |
| `Alt+Arrow` on a header            | Resize the column               |

Give the grid an accessible name with `label`, or `labelledBy` for a heading
already on the page — without one a screen reader announces only "grid".

### Server data

The grid never fetches. With `dataMode="server"`, your server sorts, filters
and pages: the grid reports each change through `onColumnSortChange`,
`onFilterChange` and `onPaginationChange`, you fetch that page, and you pass it
back as `dataSource` with the server's total as `rowCount`. The built-in pager,
row numbers and screen reader counts then cover every row the server has.
`loading` covers the rows with an overlay while a request is in flight, and a
grid with no rows shows a message, which `emptyTemplate` replaces.

### Forms

The grid draws its own search boxes, pickers and filter inputs with
`@gridkitjs/forms`, so the grid and a form beside it read "1.234,50" the same
way in the grid's `locale` and share one look. A column definition is a
`FieldDefinition`: spread one into a column and hand it to `DefinedField` for
the form field that edits the same value.

### Cell editing

A column marked `editable` edits its cells in place: Enter, F2, a
double-click or typing opens the forms input for the column's type over the
cell, Enter commits and Escape cancels. The grid parses the text in its
`locale`, checks `required` and the column's `validate`, and reports the value
through `onCellEditCommit`; it never writes it, so your handler writes it into
your rows and passes the new `dataSource`. `editTemplate` draws a custom
editor, and the `ref` starts, commits and cancels an edit.

## Roadmap

Not in GridKit yet:

- [ ] **Row editing and edit forms**: editing a whole row at once, and an
      edit form opened from a row. A form beside the grid, built from the
      same field definitions, edits a whole record meanwhile.
- [ ] **Paste**: pasting into cells and cell ranges.
- [ ] **Master-detail**: a detail row or panel that expands under a row.
- [ ] **Column groups and spanning**: grouped headers over several columns,
      and row or column spanning of cells.
- [ ] **Row drag**: dragging rows to reorder them or to move them between
      grids.
- [ ] **A server-side data adapter**: a ready-made adapter that fetches, and
      server-supplied filter values, group counts and totals. Today
      `dataMode="server"` takes the page your app fetches, and the filter
      checklist, row grouping and aggregates cover the rows of that page.
- [ ] **Tree data**: hierarchical rows from a parent id or a path.
- [ ] **Cell ranges**: selecting more than one cell at a time.

## Development

```bash
pnpm install
pnpm dev          # playground on http://localhost:5173
```

Packages resolve to **source** locally — `exports` points at `src/index.ts` and
is swapped to `dist` at publish time via `publishConfig`. Editing a package file
hot-reloads the playground immediately; never build to see a change.

## Tests

Vitest for logic in `core` and `react`; Playwright component tests, in
Chromium, Firefox and WebKit, and on a Chromium and a WebKit phone with a
touch screen, for `react`'s `DataGrid` and the `dom` behaviours it attaches,
mounting it in isolation against the real Tailwind theme rather than jsdom.

```bash
pnpm test                              # Vitest, all packages
pnpm --filter playground test:e2e        # Playwright, DataGrid only
```

See [AGENTS.md](AGENTS.md) for the full contributor guide.

## Standards

CI runs exactly this, in order:

```bash
pnpm format:check && pnpm lint && node scripts/check-mdx-tags.mjs && pnpm typecheck && pnpm test && pnpm build
```

TypeScript is `strict` with `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes`; ESLint is flat config, `strictTypeChecked`;
Prettier enforces formatting. ESM only, LF line endings, Changesets for
versioning. Releases are published by GitHub Actions, not from a laptop.

Requires Node 22 or newer. See [AGENTS.md](AGENTS.md) for the full contributor
guide.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and the pull request checklist.
Found a bug or want a feature? [Open an issue](https://github.com/gridkitjs/gridkitjs/issues/new/choose).
To report a security problem, follow the [security policy](SECURITY.md).

## License

[MIT](LICENSE) © Blagoja Blazhevski

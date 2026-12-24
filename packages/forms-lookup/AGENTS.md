# @gridkitjs/forms-lookup

The lookup input of GridKit forms, `Lookup`: a typed code resolved to a
record, with suggestions, description fields and a picker dialog with a
grid to choose from, and a grid in the dropdown in place of the
suggestions. Published. Read the root
[Structure](../../AGENTS.md#structure) section for how it fits with the
other forms packages.

## What must not go in it

It is the one forms package that may use the grid, and only through
`@gridkitjs/react`'s public API. Everything that needs no grid is built in
`@gridkitjs/forms` as `LookupBase` (`packages/forms/src/lookup/`) and
reaches this package through the renderer entry `@gridkitjs/forms/renderer`;
logic with no DOM goes in `forms-core`, browser behaviour in `forms-dom`.
This package adds the grid parts and the public `Lookup`.

The boundary is enforced, not just agreed: the `packages/forms-lookup/**`
block of `eslint.config.mjs` refuses `@gridkitjs/core`, `@gridkitjs/dom`,
`@gridkitjs/export-xlsx` and `@gridkitjs/export-pdf` and the form-library adapters
(`@gridkitjs/forms-react-hook-form`, `@gridkitjs/forms-tanstack-form`),
every other package's block refuses
`@gridkitjs/forms-lookup`, and TypeScript resolves only what
`package.json` declares. `@gridkitjs/forms` and `@gridkitjs/react` are peer
dependencies, so the app's one copy of their React contexts and
stylesheets serves the lookup too; `forms-core` and `forms-dom` are
dependencies.

Every class it renders starts with `gridkit-forms-`, listed on
`packages/theme-tailwind/docs/forms-class-names.mdx`, whose test reads this
package's sources too. The one exception is the grid's palette class,
`gridkit-light` or `gridkit-dark`, which it puts around its grids for the
scheme the dialog or dropdown is pinned to; that test allows those two from
this package alone.

## Public API

`src/index.ts` is the only entry point: `Lookup`, its props (`LookupProps`,
the union of `SingleLookupProps` and `MultipleLookupProps`) and handle,
the picker's types (`LookupPicker`, its client and server forms,
`PickerQuery`, `PickerSearchField`, `PickerGridProps`), and the types an
app writes against (`LookupOption`, `LookupSource`, `LookupDescription`,
the details, `CodeMatchKind`, `PickerPage`, `PickerSearchSlot`,
`CreateEvent`, `LookupOpenRecordEvent`),
re-exported so an app imports a lookup from this package alone.

`Lookup` maps its `picker` onto `LookupBase`'s: the dialog's title and
search fields as they are, and `renderContent` drawing `PickerGrid`
(`src/PickerGrid.tsx`), the `DataGrid` the records are chosen from. With
`dropdown="grid"` and a picker it also passes `renderDropdown`, drawing
`DropdownGrid` (`src/DropdownGrid.tsx`): the suggestions' options as a
compact `DataGrid` under the picker's columns. What both grids share (the
frame around the grid, carrying the grid's palette class for the slot's
`scheme`, the fill height, the `keydown` listener on the grid's element,
Enter and ↑ read from the focused cell, focusing the first row, the
failed-load message) is in `src/gridParts.tsx`.

## State and teardown

`Lookup` holds no lifecycle of its own: `LookupBase` holds the field, the
popup, the source, the code resolver and the picker dialog, as
[packages/forms/AGENTS.md](../forms/AGENTS.md) describes.

| Machine                     | File                   | States                                                                                                                           | Tests                          |
| --------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `PickerLoad` (forms-core's) | `src/useServerRows.ts` | `idle`, `waiting` (holds the debounce timer), `loading` (holds the request's abort), `loaded`, `failed`, each with the last page | `forms-lookup-picker.spec.tsx` |

`PickerGrid` lives while the dialog is open. In server mode
`useServerRows` makes forms-core's picker loader once, hands it the
latest `load` during render, subscribes to it with
`useSyncExternalStore` and destroys it on unmount, so a request in flight
never outlives the dialog. In client mode `searchRows`
(`src/pickerSearch.ts`) filters the rows by the search fields, with no
state. The grid's row selection is the dialog's keys, controlled both
ways. The grid has no row-activation event, so with one value Enter on a
row is read by a `keydown` listener on the grid's element, attached in a
layout effect that removes it, from `getFocusedCell` and `getPageRows`.
The same listener takes Ctrl+Enter on a row before the grid sees it, which
would toggle the row, and chooses through the slot. The grid's `height` is
the picker's, so the forms stylesheet can fit it to the dialog.

`DropdownGrid` lives while the dropdown is open and holds no state: its
rows are the `data` of the slot's options, its selection the value's keys,
and the source's next page comes through the grid's `infiniteScroll`. The
same kind of `keydown` listener chooses on Enter and hands focus back to
the code field on ↑ from the first row, both before the grid acts on the
key; a row click chooses through `onRowClick`.

## Commands

```bash
pnpm --filter @gridkitjs/forms-lookup test        # Vitest
pnpm --filter @gridkitjs/forms-lookup typecheck
pnpm --filter @gridkitjs/forms-lookup lint
pnpm --filter @gridkitjs/forms-lookup build       # tsup, only for publishing
```

## Tests

Vitest covers server rendering (`src/ssr.test.tsx`) and the client-mode
search (`src/pickerSearch.test.ts`); everything drawn is
tested through Playwright in `apps/playground/tests-ct/`
(`forms-lookup*.spec.tsx`; the dropdown grid in
`forms-lookup-dropdown.spec.tsx`, with its 10,000-record timing), see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md). Its demos are
on the playground's lookup page, `/lookup.html`. The packed tarball is
installed by the `vite-react`, `vite-css` and `next-app` smoke apps, which
draw a lookup with a picker (see
[scripts/AGENTS.md](../../scripts/AGENTS.md#package-verification)).

## Docs

`packages/forms-lookup/docs/`: `overview.mdx` (installing it, when to use
it instead of `Select`, its parts, a complete example on a server, dependent
lookups, events, and changing a default with `onBeforeChange`,
`onBeforeCommit` and `matchCode`), `lookup.mdx` for `Lookup` with its
suggestions and dropdown grid, and `picker.mdx` for the picker dialog. Its
overview's "Exports" table names every export of `src/index.ts` with the
page that documents it, and every page links back to the overview. The
writing rules are in [.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests, docs and
README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).

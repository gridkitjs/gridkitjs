# @gridkitjs/forms-lookup

The lookup input of GridKit forms, `Lookup`: a typed code resolved to a
record, with suggestions and description fields. Private until its first
release, so it needs no changeset yet. Read the root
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
block of `eslint.config.mjs` refuses `@gridkitjs/core`, `@gridkitjs/dom`
and `@gridkitjs/export-xlsx`, every other package's block refuses
`@gridkitjs/forms-lookup`, and TypeScript resolves only what
`package.json` declares. `@gridkitjs/forms` and `@gridkitjs/react` are peer
dependencies, so the app's one copy of their React contexts and
stylesheets serves the lookup too; `forms-core` and `forms-dom` are
dependencies.

Every class it renders starts with `gridkit-forms-`, listed on
`packages/theme-tailwind/docs/forms-class-names.mdx`, whose test reads this
package's sources too.

## Public API

`src/index.ts` is the only entry point: `Lookup`, its props (`LookupProps`,
the union of `SingleLookupProps` and `MultipleLookupProps`) and handle,
and the types an app writes against (`LookupOption`, `LookupSource`,
`LookupDescription`, the details, `CodeMatchKind`), re-exported so an app
imports a lookup from this package alone.

## State and teardown

`Lookup` holds no lifecycle of its own: `LookupBase` holds the field, the
popup, the source and the code resolver, as
[packages/forms/AGENTS.md](../forms/AGENTS.md) describes.

## Commands

```bash
pnpm --filter @gridkitjs/forms-lookup test        # Vitest
pnpm --filter @gridkitjs/forms-lookup typecheck
pnpm --filter @gridkitjs/forms-lookup lint
pnpm --filter @gridkitjs/forms-lookup build       # tsup, only for publishing
```

## Tests

Vitest covers server rendering (`src/ssr.test.tsx`); everything drawn is
tested through Playwright in `apps/playground/tests-ct/`
(`forms-lookup*.spec.tsx`), see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md). Its demos are
on the playground's lookup page, `/lookup.html`.

## Docs

`packages/forms-lookup/docs/`: the overview and one page per component.
The writing rules are in [.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Private until its first release, which drops `"private"` and adds a
first-release changeset. From then on a change to what it ships needs a
changeset, as for every published package; see
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).

---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "apps/playground/tests-ct/**"
---

# Tests

This rule applies to every test in the repo: the Vitest files next to the
code and the Playwright component tests in `apps/playground/tests-ct/`.

Two layers, at two different points in the stack.

## Vitest

**Vitest** covers logic — reducers, selection/sizing/ordering transforms,
anything that runs without a DOM. Test files sit next to the code as
`*.test.ts` in `src/`.

```bash
pnpm test                            # all packages
pnpm --filter @gridkitjs/core test     # one package
```

`react`, `dom` and `export-pdf` each have their own Vitest notes in their
`AGENTS.md`; `export-pdf` keeps the tests that read whole files back in
`tests/`, beside `src/`.
Prefer testing logic in `core`, where no DOM is required.

## Playwright component tests

**Playwright component tests** cover `react`'s `DataGrid` and the `dom`
behaviours it attaches — pointer drags, keyboard navigation, real layout and
`ResizeObserver`, all of which need an actual browser rather than jsdom. They
live in `apps/playground/tests-ct/`;
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md) covers how they
run, their commands and where a new one goes. A new `DataGrid` or `dom`
behavior needs a Playwright test the same way new `core` logic needs a Vitest
one.

They run in three desktop browsers, one Playwright project each: `chromium`,
`firefox` and `webkit`. Every test passes in all three; one that cannot run
in a browser skips there with a one-line reason, as the clipboard spec's
WebKit skips do. Run one browser with
`pnpm --filter playground test:e2e --project=firefox`. Two phone projects,
`chromium-touch` and `webkit-touch`, run only the tests tagged `@touch`, with
a touch screen; see
[A touch test](../../apps/playground/AGENTS.md#a-touch-test).

## Coverage

CI's `e2e` check (see [Standards](../../AGENTS.md#standards) in the root
`AGENTS.md`) fails if line, statement or function coverage over
`packages/react/src/DataGrid/`, `packages/dom/src/`, `packages/forms-dom/src/`,
`packages/forms/src/`, `packages/forms-lookup/src/`,
`packages/forms-react-hook-form/src/` and `packages/forms-tanstack-form/src/`
drops below 80%, measured over all seven together.
Coverage is collected in the Chromium project only
(`pnpm --filter playground test:e2e:coverage`); Firefox and WebKit run the
same tests uninstrumented.

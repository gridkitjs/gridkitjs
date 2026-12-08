# @gridkitjs/forms-react-hook-form

Binds the forms inputs to react-hook-form: `useFormsController`,
`FormsController`, `withInputErrors` and `useFormWarnings`. Published. Read the root
[Structure](../../AGENTS.md#structure) section for how it fits with the
other forms packages.

## What must not go in it

Library glue only. The binding itself (library state to input props and
back, the input check, restarting on a reset, error timing) is
`useFieldBinding` and `useInputCheck` in `@gridkitjs/forms`
(`packages/forms/src/binding/`), shared with every other adapter, and
this package adds what is react-hook-form's alone: `useController`, the
`rules.validate` entry, the resolver wrapper, revalidating by the form's
modes and the resolver warning. Anything a second adapter would need goes
in `forms`, not here. It holds no form state: values, errors, flags and
the submit stay with react-hook-form.

The boundary is enforced, not just agreed: the
`packages/forms-react-hook-form/**` block of `eslint.config.mjs` refuses
every grid package, `@gridkitjs/forms-lookup`, `@gridkitjs/forms-core`
and `@gridkitjs/forms-dom` (it reaches every input and type through
`@gridkitjs/forms`), `@tanstack/*` and the other adapter,
`@gridkitjs/forms-tanstack-form`; every other package's block refuses
this one. `@gridkitjs/forms`, React and react-hook-form are peer
dependencies, so the app's one copy of each serves the binding. It
renders no class of its own, so it is not on the forms class-name list.

## Public API

`src/index.ts` is the only entry point: `useFormsController` and
`FormsController` with their props and return types
(`useFormsController.ts`), `withInputErrors` (`withInputErrors.ts`),
`INPUT_RULE` (`inputRule.ts`) and `useFormWarnings` with `FormWarnings`
(`useFormWarnings.ts`). `revalidate.ts`, `dev.ts` and `useFormControl`
are internal.

## How it works

- **The input check as a rule.** `withInputRule` (`inputRule.ts`) puts
  `check.error() ?? true` first in `rules.validate`, under `INPUT_RULE`
  (`"input"`). The app's `validate` follows: a function under
  `"validate"`, a record with its keys; an app rule already named
  `"input"` runs inside the same entry, once the input check passes, so
  `error.type` `"input"` always means an input check ran. A `WeakMap`
  from the entry to its check lets `withInputErrors` find the check again
  from a resolver's `options.fields`.
- **Resolvers.** react-hook-form runs no field rules when a resolver is
  set. `withInputErrors` runs the app's resolver, then each validated
  name's input check, by path; it marks what it returns in a `WeakSet`,
  and `warnUnwrappedResolver` (`dev.ts`) warns once per `control` in a
  development build when the form's resolver lacks the mark.
- **Revalidating by the form's modes.** `control` offers no field
  `trigger`, so when `useFieldBinding` asks to revalidate,
  `revalidateEvent` (`revalidate.ts`) picks the field event that makes
  react-hook-form validate under its `mode` and `reValidateMode`: the
  form's current value handed to `field.onChange` again, a
  `field.onBlur()`, or nothing where only a submit validates. The value
  is read from `control._formValues`, not the render's `field.value`: an
  input revalidates in the same event as the change it just handed over.
- **The handle.** `useHandleRef` gives the input's handle to
  `field.ref`, which `shouldFocusError` focuses, and to the app's
  `handleRef`.
- **Warnings.** The form's warning store is `warningStoreFor(control)`
  from `@gridkitjs/forms`, found by `useFormControl` (the `control` given,
  else the `FormProvider`'s). `useFormsController` hands it to
  `useFieldBinding` with the field's `warn` and `warnOn` and
  `control._formValues` as the rules' `values`; `useFormWarnings` reads
  the same store's `list` through `useSyncExternalStore`. The runner is
  forms-core's; react-hook-form never sees a warning.

## State and teardown

No lifecycle of its own: the input's is the forms-core controller's, the
binding's is `useFieldBinding`'s, and the form's is react-hook-form's.
The module-level `WeakMap` and `WeakSet`s hold no listeners and let go
of a rule, a resolver or a form with it. A field's warning rules leave
the form's store when its binding unmounts.

## Commands

```bash
pnpm --filter @gridkitjs/forms-react-hook-form test        # Vitest
pnpm --filter @gridkitjs/forms-react-hook-form typecheck
pnpm --filter @gridkitjs/forms-react-hook-form lint
pnpm --filter @gridkitjs/forms-react-hook-form build       # tsup, only for publishing
```

## Tests

Vitest covers the parts without React, next to them: merging the input
rule (`inputRule.test.ts`), `withInputErrors` (`withInputErrors.test.ts`),
`revalidateEvent` (`revalidate.test.ts`) and the warning
(`dev.test.ts`). Everything bound to an input is tested through
Playwright in `apps/playground/tests-ct/forms-react-hook-form.spec.tsx`,
and its warnings in `forms-warnings.spec.tsx`, with the harnesses in `tests-ct/support/formLibraries/`, see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md); `src/`
counts toward the coverage threshold. Its demo is on the playground's
form libraries page, `/form-libraries.html`, whose form
`accessibility.spec.tsx` scans with its errors showing. The packed tarball
is installed and type-checked by the `vite-react` smoke app, which binds a
field through a wrapped zod resolver (see
[scripts/AGENTS.md](../../scripts/AGENTS.md#package-verification)).

## Docs

`packages/forms-react-hook-form/docs/overview.mdx`, one page, linking to
`packages/forms/docs/form-libraries.mdx` for the shared binding rather
than repeating it. The writing rules are in
[.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests, docs and
README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).

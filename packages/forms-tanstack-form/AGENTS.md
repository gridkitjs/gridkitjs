# @gridkitjs/forms-tanstack-form

Binds the forms inputs to TanStack Form: `useFormsField`, `FormsField`,
`focusFirstInvalid` and `useFormWarnings`. Published. Read the root [Structure](../../AGENTS.md#structure)
section for how it fits with the other forms packages.

## What must not go in it

Library glue only. The binding itself (library state to input props and
back, the input check, restarting on a reset, error timing) is
`useFieldBinding` and `useInputCheck` in `@gridkitjs/forms`
(`packages/forms/src/binding/`), shared with every other adapter, and
this package adds what is TanStack Form's alone: `useField`, the composed
`onChange` validator, the submit flag read from the form's store and the
handle registry `focusFirstInvalid` reads. Anything a second adapter
would need goes in `forms`, not here. It holds no form state: values,
errors, flags and the submit stay with TanStack Form.

The boundary is enforced, not just agreed: the
`packages/forms-tanstack-form/**` block of `eslint.config.mjs` refuses
every grid package, `@gridkitjs/forms-lookup`, `@gridkitjs/forms-core`
and `@gridkitjs/forms-dom` (it reaches every input and type through
`@gridkitjs/forms`), `react-hook-form`, `@hookform/*` and the other
adapter, `@gridkitjs/forms-react-hook-form`; every other package's block
refuses this one. `@gridkitjs/forms`, React and `@tanstack/react-form`
are peer dependencies, so the app's one copy of each serves the binding.
The peer floor, 1.33.3, is the first release that re-exports
`useSelector`, which reads the submit flag reactively. It renders no
class of its own, so it is not on the forms class-name list.

## Public API

`src/index.ts` is the only entry point: `useFormsField` and `FormsField`
with their option, return and name types (`useFormsField.ts`) and
`focusFirstInvalid` (`focusFirstInvalid.ts`), and `useFormWarnings` with
`FormWarnings` (`useFormWarnings.ts`). `inputValidator.ts`,
`registerHandle` and `warningStoreOf` are internal.

## How it works

- **The input check as a validator.** `withInputCheck`
  (`inputValidator.ts`) hands `useField` the app's `validators` with
  `onChange` composed: `check.error()` when the input holds an error,
  else the app's `onChange`, called when a function and run through
  `fieldApi.parseValueWithSchema` when a Standard Schema. TanStack Form
  runs `onChange` at a submit too, so the input's error refuses it. An
  error set from outside (`setMeta`, `setErrorMap`) would not survive the
  library's next validation, hence a validator. Every other validator is
  passed on untouched.
- **Error timing.** TanStack Form leaves when errors show to the app, so
  the binding uses `errorTiming: "showMessages"`, with `submitted` read
  from the form's store through `useSelector` (`submissionAttempts > 0`).
  The setting is read where the hook runs, above a `Form` the same
  component draws.
- **Revalidating.** `field.validate("change")` runs the field's
  `onChange` validators on the form's current value, which a change
  handed over in the same event has already reached.
- **The handle registry.** `useForm` returns a copy of the form, while
  `onSubmitInvalid` receives the form itself; the store is the one object
  both hold. `registerHandle` keeps each bound input's handle under its
  field's name in a `WeakMap` keyed by `form.store`, and
  `focusFirstInvalid` takes the registered names whose
  `getFieldMeta(name)?.errors` is non-empty, picks the first handle in
  document order (`firstInvalidHandle`) and focuses it.
- **Warnings.** The form's warning store is `warningStoreOf(form)`,
  `warningStoreFor(form.store)` from `@gridkitjs/forms`, keyed by the
  store for the same reason as the handle registry. `useFormsField` hands
  it to `useFieldBinding` with the field's `warn` and `warnOn` and
  `form.store.state.values` as the rules' `values`; `useFormWarnings`
  reads the same store's `list` through `useSyncExternalStore`. The
  runner is forms-core's; TanStack Form never sees a warning.

## State and teardown

No lifecycle of its own: the input's is the forms-core controller's, the
binding's is `useFieldBinding`'s, and the form's is TanStack Form's. The
handle registry holds no listeners: the handle ref's cleanup takes a
handle out, and the `WeakMap` lets go of a form's handles with its
store. A field's warning rules leave the form's warning store when its
binding unmounts.

## Commands

```bash
pnpm --filter @gridkitjs/forms-tanstack-form test        # Vitest
pnpm --filter @gridkitjs/forms-tanstack-form typecheck
pnpm --filter @gridkitjs/forms-tanstack-form lint
pnpm --filter @gridkitjs/forms-tanstack-form build       # tsup, only for publishing
```

## Tests

Vitest covers the parts without React, next to them: composing the
validators (`inputValidator.test.ts`) and the document-order pick and
registry (`focusFirstInvalid.test.ts`). Everything bound to an input is
tested through Playwright in
`apps/playground/tests-ct/forms-tanstack-form.spec.tsx`, and its warnings
in `forms-warnings.spec.tsx`, with the
harnesses in `tests-ct/support/formLibraries/`, see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md); `src/`
counts toward the coverage threshold. Its demo is on the playground's
form libraries page, `/form-libraries.html`, whose form
`accessibility.spec.tsx` scans with its errors showing. The packed tarball
is installed and type-checked by the `vite-react` smoke app, which binds a
field with `useFormsField` and another with `FormsField` (see
[scripts/AGENTS.md](../../scripts/AGENTS.md#package-verification)).

## Docs

`packages/forms-tanstack-form/docs/overview.mdx`, one page, linking to
`packages/forms/docs/form-libraries.mdx` for the shared binding rather
than repeating it. The writing rules are in
[.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests, docs and
README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).

# @gridkitjs/forms-tanstack-form

## 0.1.1

### Patch Changes

- Updated dependencies [3cc43e7]
- Updated dependencies [3cc43e7]
  - @gridkitjs/forms@0.2.0

## 0.1.0

### Minor Changes

- 237721a: First release of `@gridkitjs/forms-tanstack-form`, which binds every
  GridKit forms input, `Lookup` included, to a TanStack Form form.
  `@gridkitjs/forms`, React 19 and `@tanstack/react-form` 1.33.3 or later
  are peer dependencies.

  - `useFormsField` is `useField` for a forms input: it returns `props` to
    spread onto the input, with the value, the change and blur handlers, the
    name, the handle and the field's errors as the input's `message`.
    `FormsField` is the same as a component, for an array field's lines.
  - The inputs keep reading and checking what is typed: text an input
    cannot read, its own rules (`required`, `min`) and a lookup code still
    being checked block the submit, beside the field's `validators`, which
    take a function or a Standard Schema as in TanStack Form.
  - `focusFirstInvalid`, given as `onSubmitInvalid`, focuses the first field
    with an error in document order after a refused submit.
  - `updateOn: "commit"` hands the form a value only once an edit commits.
  - Warnings, which never block a submit: a field's `warn` rules report
    them, and `useFormWarnings(form)` reads them, its `store.check()`
    letting a submit handler ask "save anyway?".

  The library keeps every value, error, flag and the submit; the adapter
  adds no form state beyond the warnings.

### Patch Changes

- Updated dependencies [fa7e061]
- Updated dependencies [23c5489]
- Updated dependencies [d557a67]
- Updated dependencies [d557a67]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [c949161]
- Updated dependencies [0429fe8]
- Updated dependencies [23395f6]
- Updated dependencies [0429fe8]
- Updated dependencies [6c1d644]
- Updated dependencies [c949161]
- Updated dependencies [74c3d98]
- Updated dependencies [f179192]
- Updated dependencies [c949161]
- Updated dependencies [5098846]
- Updated dependencies [ce173b1]
- Updated dependencies [06fabd4]
- Updated dependencies [d20ccb1]
- Updated dependencies [66c5f18]
- Updated dependencies [0934df6]
- Updated dependencies [06fabd4]
- Updated dependencies [66c5f18]
- Updated dependencies [66c5f18]
- Updated dependencies [66c5f18]
- Updated dependencies [06fabd4]
- Updated dependencies [8dedcf0]
- Updated dependencies [734f5a7]
- Updated dependencies [23395f6]
- Updated dependencies [23395f6]
- Updated dependencies [fa7e061]
- Updated dependencies [0429fe8]
- Updated dependencies [ce173b1]
- Updated dependencies [d20ccb1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [e8fcdba]
- Updated dependencies [86602bd]
- Updated dependencies [86602bd]
- Updated dependencies [e8fcdba]
- Updated dependencies [ce173b1]
- Updated dependencies [c949161]
- Updated dependencies [23c5489]
- Updated dependencies [0429fe8]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [48aa55a]
- Updated dependencies [d557a67]
  - @gridkitjs/forms@0.1.0

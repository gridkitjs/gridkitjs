---
"@gridkitjs/forms-tanstack-form": minor
---

First release of `@gridkitjs/forms-tanstack-form`, which binds every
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

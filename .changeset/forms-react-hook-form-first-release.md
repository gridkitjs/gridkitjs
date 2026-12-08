---
"@gridkitjs/forms-react-hook-form": minor
---

First release of `@gridkitjs/forms-react-hook-form`, which binds every
GridKit forms input, `Lookup` included, to a react-hook-form form.
`@gridkitjs/forms`, React 19 and `react-hook-form` 7.55 or later are peer
dependencies.

- `useFormsController` is `useController` for a forms input: it returns
  `props` to spread onto the input, with the value, the change and blur
  handlers, the name, the ref react-hook-form focuses and the field's
  error as the input's `message`. `FormsController` is the same as a
  component, for a field array's lines.
- The inputs keep reading and checking what is typed: text an input
  cannot read, its own rules (`required`, `min`) and a lookup code still
  being checked block the submit, through a `rules.validate` entry named
  `INPUT_RULE`.
- `withInputErrors(resolver)` wraps a schema resolver so those input
  errors still block the submit, since react-hook-form runs no field rules
  when a resolver is set; a development build warns once when a form's
  resolver is not wrapped.
- `updateOn: "commit"` hands the form a value only once an edit commits.
- Warnings, which never block a submit: a field's `warn` rules report
  them, and `useFormWarnings(control)` reads them, its `store.check()`
  letting a submit handler ask "save anyway?".

The library keeps every value, error, flag and the submit; the adapter
adds no form state beyond the warnings.

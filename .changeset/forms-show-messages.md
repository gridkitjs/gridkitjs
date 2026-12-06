---
"@gridkitjs/forms": minor
---

`showMessages` decides when a field's own messages show (its validators,
`required`, text it cannot read, a refused commit): `"touched"`, the
default and the behaviour so far (the first commit attempt or a `Form`'s
submit), `"input"` (from the user's first change), `"submit"` (only once a
`Form`'s submit or `revealMessages()` reveals them) or `"always"` (from
the start). It is a setting on `FormsProvider`, `Form`, `FormSection`,
`Fieldset` and `Field`, the nearest winning, and a prop of every input
and of `useFieldInput`. The app's `message` always shows. `useField`
returns it, for an input of your own to follow, and `ShowMessages` is
exported; it may gain a member in a minor release.

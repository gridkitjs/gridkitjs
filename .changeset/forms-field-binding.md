---
"@gridkitjs/forms": minor
---

Adds `useFieldBinding`, which binds any forms input to a field of a form
library: it takes the library's value, flags and errors and its `setValue`,
`markBlurred` and `revalidate` calls, and returns `BoundInputProps` to spread
onto the input. `useInputCheck` gives the library the input's own error as a
rule, so the library refuses a submit while the input holds text it cannot
read, and `libraryErrorText` reads the text of a library's error. With the
types `FieldBindingOptions`, `BindingOptions` and `UpdateOn`.

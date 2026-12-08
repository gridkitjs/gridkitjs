---
"@gridkitjs/forms-core": minor
---

Adds `createWarningStore`, which runs a form's warning rules apart from its
validation: a `WarningRule` takes a field's value and a `WarningContext`
(`name`, the form's `values`, an abort `signal`) and answers a message or
none, at once or as a promise, and its message shows as a `"warning"`, so it
never blocks. The `WarningStore` registers fields, runs one field's rules
(`run`) or every field's (`check()`, for a submit), and lists the warnings
(`get`, `list`, `subscribe`); a newer run, `clear`, removing a field and
`destroy` abort a run and drop its late answer, and a rule that throws is
reported to `onError` and counts as no warning. Each field's lifecycle is a
`WarningCheck` moved by `warningReducer`. With the types `WarningField`,
`FieldWarnings`, `WarningStoreOptions` and `WarningAction`.

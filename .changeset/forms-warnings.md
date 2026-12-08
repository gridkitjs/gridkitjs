---
"@gridkitjs/forms": minor
---

Adds warnings without a form library. `useWarnings()` makes a `WarningStore`
for the component's lifetime, and `useFieldWarnings({ store, name, rules,
warnOn, value })` returns `{ message, onChange, onCommit }` to spread onto an
input: its `WarningRule`s run on commit (or on each change with `warnOn:
"change"`) and their messages show with the `warning` severity. A warning
never blocks a submit, and `store.check()` runs every field's rules and
resolves with the warnings, for a "save anyway?" question at submit. With the
types `FieldWarningsOptions`, `FieldWarningsProps`, `WarnOn`, `WarningRule`,
`WarningContext`, `WarningStore` and `FieldWarnings`.

---
"@gridkitjs/core": minor
---

`ColumnType` is now `FieldType` from `@gridkitjs/forms-core`, with the same
members; nothing changes for code that uses it. A number column's display
options come from forms-core's `fieldNumberOptions`, so a cell and a forms
number input agree on a currency's digits and a percent's scale.

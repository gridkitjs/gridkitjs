---
"@gridkitjs/core": patch
"@gridkitjs/forms-core": patch
---

The doc comments of `FieldType` (and the grid's `ColumnType`, the same type),
`ResolvedToolbarItem` and `ResolvedMenuEntry` say a minor release may add a
member, so a `switch` over one needs a `default`. The stability page lists
them as growable.

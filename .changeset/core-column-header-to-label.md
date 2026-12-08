---
"@gridkitjs/core": minor
---

Breaking: `ColumnDefinition.header` is now `label`, the name a form field
shares through `FieldDefinition`. `header` is removed, with no alias.
`headerTemplate` and `headerClassName` keep their names, and so does
`ExportColumn.header`.

**Before:** `{ field: "price", header: "Price" }`

**After:** `{ field: "price", label: "Price" }`

**To migrate,** rename `header:` to `label:` in every column definition. The
label names the column wherever the header did: the header cell, the column
chooser, group chips, the filter menu, exports and announcements.

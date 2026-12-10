---
"@gridkitjs/core": patch
---

The grid controller reports, once, through `console.error`, a column with `editable` set while `getRowId` is not: rows are then told apart by position, so an edit open while the rows move follows the place rather than the row.

---
"@gridkitjs/core": patch
---

The last optional inputs that refused an explicit `undefined` under `exactOptionalPropertyTypes` now take one, as every grid option already does: `AggregateSpec`'s `id` and `alignment`, `CellTextOptions.locale` (for `parseCellText` and `formatCellEditText`) and the `locale` of `ExportSource.options` (for `buildExportTable`, `exportFile` and `exportPrintDocument`), and in `@gridkitjs/core/renderer` every field of `ColumnValueQuery` (and so of `ColumnValueCacheQuery`) and the `combinator` of a `setConditions` action. Code that passes `{ locale: maybeLocale }` compiles without spreading it in conditionally; nothing changes at run time.

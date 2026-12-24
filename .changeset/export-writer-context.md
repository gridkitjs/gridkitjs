---
"@gridkitjs/core": minor
---

An export writer is told more about the grid. `ExportDataRow.row` is the
app's own row object, for a writer that styles or links a row by a field the
export leaves out. `ExportWriteContext.label` is the grid's `label`, and
`ExportWriteContext.columnIds` the id of every data column, hidden and
`exportable: false` ones included. All three are optional in their types, so a
table or a context built by hand still compiles. The `options` of an
`ExportFileSource` may carry the `label`.

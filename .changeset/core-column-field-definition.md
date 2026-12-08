---
"@gridkitjs/core": minor
---

`ColumnDefinition` extends `FieldDefinition` from `@gridkitjs/forms-core`,
so one definition can drive a column and a form field: spread it into a
column and add the grid's own settings (`{ ...price, width: 120 }`).
`FieldDefinition`, `FieldType` and `FieldFormat` are exported from
`@gridkitjs/core` too, and `FieldPath` is now forms-core's, the same type
under the same name.

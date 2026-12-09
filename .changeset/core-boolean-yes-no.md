---
"@gridkitjs/core": minor
"@gridkitjs/react": minor
---

The default `booleanTrue` and `booleanFalse` messages are "Yes" and "No",
the words a forms `Checkbox` shows in display mode, so a `FieldDefinition`
shared by a grid column and a `DefinedField` prints a boolean the same way in
both. Before, a boolean cell read "true" or "false"; now it reads "Yes" or
"No", and so do the filter menu's boolean value list, the excel filter's
checklist, group headers, a boolean `min` or `max` in the footer, a group
row or its summary row, and the text an export writes (`toCsv`, `toTsv`,
`toHtmlTable`, print and copy). A spreadsheet export and `values: "raw"`
still write real booleans.

`formatAggregateValue` takes the messages as an optional fifth argument, as
`formatCellValue` does, and reads a boolean result in their words; without
them it still reads "true" or "false".

To keep the old words, pass them as messages:

```tsx
<DataGrid messages={{ booleanTrue: "true", booleanFalse: "false" }} />
```

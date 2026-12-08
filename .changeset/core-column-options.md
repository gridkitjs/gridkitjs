---
"@gridkitjs/core": minor
---

A column's `options` (`{ value, label }[]`, from the shared field definition)
now decide how the grid reads and orders it. A cell holding an option's
`value` shows its `label` in the cell, group headers, the filter checklist
and exports' formatted text, and the search box and the text operators match
that label; an export's typed value stays the key, and a `valueFormatter`
still decides the text. The column sorts, groups and lists its checklist
values in the options' order, with values no option holds after them. Its
filter menu offers Equals, Does not equal and the blank tests
(`resolveColumnFilterMenu` gives `eq`, `ne`, `isEmpty`, `isNotEmpty`) unless
its `filterMenu.operators` name others. A column without `options` is
unchanged.

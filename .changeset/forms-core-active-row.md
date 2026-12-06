---
"@gridkitjs/forms-core": minor
---

Adds `moveActive`, where a listbox's active row goes for the arrow keys,
Home, End, PageUp and PageDown (stopping at the ends, never on a group
header), and `typeaheadRow`, the row a typed buffer finds by folded label.
Both take `DisabledOptions`: `"skip"` (the default) passes over disabled
options, `"focus"` makes them reachable.

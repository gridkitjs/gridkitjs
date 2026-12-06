---
"@gridkitjs/forms-dom": minor
---

Adds `attachListbox`, the behaviour of a choice input's option list,
virtualized or not: the arrow keys, Home, End, PageUp and PageDown move the
active option (stopping at the ends, never on a group header), printable
keys find one by its label, Enter, Space and clicks choose, and with several
values Shift ranges and Ctrl+A chooses all. `focus: "active-descendant"`
keeps focus in a combobox; `focus: "roving"` makes the list one tab stop.
Disabled options are skipped unless `disabledOptions` is `"focus"`.

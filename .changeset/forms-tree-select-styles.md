---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `TreeSelect` (`gridkit-forms-tree-select`): its control
as a `Select`'s, and its popup's tree (`gridkit-forms-tree`) as an option
list, each node (`-tree-item`) indented by its level times the new
`--gridkit-forms-tree-indent` token, with its expander (`-tree-item-toggle`),
which turns down as the node opens and points the other way in a
right-to-left page, its tick and its label. The row under a node whose
children load is muted (`is-pending`). In forced colours the active node
is drawn in `Highlight`, and under a coarse pointer each node and expander
is at least the minimum target size.

---
"@gridkitjs/forms-dom": minor
---

`attachListbox` drives a tree drawn as a flat list: with `tree: true` and
rows carrying `level`, `expanded` and `parent`, → opens a closed row or
moves to an open one's first child, ← closes an open row or moves to its
parent (mirrored right to left), and `*` opens every sibling, each asked of
the renderer through `onExpand(index, expand, nativeEvent)` (`expand` is a
`ListboxExpand`). `expander` names a row's expander by selector, so a click
on it opens or closes the row instead of choosing it.

---
"@gridkitjs/forms-core": minor
---

`tickNode`, `tickState` and `tickedFromValue` take an optional
`TreeTickOptions` last: with `{ throughDisabled: true }` a tick carries
through a disabled node to the enabled nodes below it, and the disabled
node's state follows theirs. Without it a disabled node locks its subtree,
as before.

Adds `moveInTree(rows, from, move, disabledOptions?)`, which moves a tree's
active row to its nearest ancestor (`"parent"`) or its first child
(`"firstChild"`), skipping rows it cannot land on, over
`TreeNavigableRow`s (a `NavigableRow` with `level` and `parent`).

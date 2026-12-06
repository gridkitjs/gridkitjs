---
"@gridkitjs/forms": minor
---

Add `TreeSelect`, a choice from a hierarchy: a `Select` whose popup is a
tree. Its value is the chosen node's key; with `multiple`, the ticked
nodes' keys shown as chips, where a tick cascades down to the children and
up to a parent whose children are all ticked (`cascade`), and `valueMode`
(`"all"`, `"leaves"` or `"parent"`) says which ticked nodes the value
holds. A disabled node locks its subtree unless `tickThroughDisabled` lets
ticks pass through it. → and ← open, close and move between levels
(swapped in a right-to-left page), `*` opens every sibling, and a press on
the expander opens a node. `searchable` keeps every match with its path
open. The tree comes from `options`, or from a `TreeSource` whose
`children` loads a node's children as it opens, with a loading row and
"Try again" on failure. A tree of more than 100 nodes draws only the rows
in view. The control is `aria-haspopup="tree"`, the popup a `role="tree"`
of `treeitem` rows with their level, place and `aria-checked`.

```tsx
<Field label="Department">
  <TreeSelect name="department" options={departments} searchable />
</Field>
```

It also exports `TreeSource` and re-exports `TreeOption` and
`TreeValueMode` from `@gridkitjs/forms-core`.

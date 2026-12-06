---
"@gridkitjs/forms-core": minor
---

Adds several-value selection for the choice inputs: `addKeys`,
`removeKeys`, `toggleKey`, `rangeKeys` (a Shift range in list order),
`selectAll` with its tri-state `scopeState`, a maximum count
(`canAddKey`, `canSelectAll`), `clearKeys`, `sameKeys` and `keyChanges`
(the keys a change added and removed). A value with several keys is a
`KeyList`: the keys in the order chosen, or `null` when empty.

Adds the tree model: `createTreeIndex`, `tickNode` and `tickState` (ticks
carrying down to enabled descendants and up to complete parents, with
`"mixed"` parents), `treeValue` and `tickedFromValue` in the `"all"`,
`"leaves"` and `"parent"` value modes, `flattenTree` for the visible rows,
`searchTree`, which keeps every hit with its path, and
`childrenLoadReducer` for children loading on demand.

---
"@gridkitjs/forms-dom": minor
---

Adds two behaviours for a choice input's chips. `attachRovingFocus(root,
options)` moves focus through a group of stops with the arrow keys, Home
and End (mirrored right to left), keeping one of them the group's tab
stop unless `tabStop: false`, and hands keys it does not take to `onKey`.
`attachOverflowCount(container, { items, reserve, onCount })` counts how
many items fit on one line while leaving room for a "+3" after them, and
recounts as the container or its items resize.

`attachCombobox` takes two optional options: `drivesField`, for a search
box whose text is only a query (it then calls the controller's `focus`,
`blur`, `commit` and `revert` itself, and commits on Enter while closed),
and `isInside`, the elements focus can move to without leaving the field,
such as a chip's remove button.

---
"@gridkitjs/forms-dom": minor
"@gridkitjs/dom": minor
---

`createRowVirtualizer` can keep one row drawn while the window scrolls away from it: `keepRow(index)` keeps it until `keepRow(null)` or `destroy()`. While that row is outside the window, the range `onRange` reports carries it as `kept: { index, spaceBefore, spaceAfter }`, the spacers to draw before and after it in place of the one spacer on its side, so the rows' total height stays the same; `kept` is `null` otherwise. `onRange` now receives a `RowVirtualizerRange`, the `VisibleRange` it received before plus `kept`, and both packages export it with `KeptRow`.

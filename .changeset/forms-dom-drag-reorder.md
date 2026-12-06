---
"@gridkitjs/forms-dom": minor
---

Adds `attachDragReorder`, which lets a mouse or a pen drag the rows of a
listbox standing alone into a new order: a press that moves a few pixels
starts a drag, the list captures the pointer and scrolls near its edges,
`onDragChange` reports where the row would land and `onDrop` where it was
let go. Escape, a release outside the list or lost capture drop nothing,
and a touch is left to scroll.

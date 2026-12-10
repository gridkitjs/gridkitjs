---
"@gridkitjs/react": minor
---

In a `virtualized` grid, the row holding an open cell editor stays drawn while the grid scrolls away from it, so the editor keeps the text typed in it and the browser's focus. A key pressed in an editor scrolled out of view brings it back, and an edit that ends with focus in its editor (Enter, Escape, the `ref`) scrolls its cell back into view as focus returns to it.

An edit the grid ends itself, because its cell can no longer be edited (its row left the page or the data, its column was hidden, `editable` turned false), gives the focus its editor held to the grid's focused cell, clamped into the rows and columns left, without scrolling to it: a row removed while the grid is scrolled away no longer pulls the grid back to where it was.

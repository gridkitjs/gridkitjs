---
"@gridkitjs/react": minor
---

In a `virtualized` grid, the row holding an open cell editor stays drawn while the grid scrolls away from it, so the editor keeps the text typed in it and the browser's focus. A key pressed in an editor scrolled out of view brings it back, and an edit that ends with focus in its editor (Enter, Escape, the `ref`) scrolls its cell back into view as focus returns to it.

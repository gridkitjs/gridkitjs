---
"@gridkitjs/react": patch
---

`DataGridApi.subscribe` listeners hear every change to the cell edit, each character typed in an editor included, so a listener reading `getCellEdit()` sees the draft as it is typed. They were called only when a render changed the grid's state, view or focus, which typing does not.

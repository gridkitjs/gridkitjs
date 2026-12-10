---
"@gridkitjs/react": minor
---

`DataGridApi` starts and ends a cell edit from code: `startCellEdit({ rowId, columnId })` opens the editor and moves focus into it, drawing and scrolling to a row a virtualized grid has not drawn, and returns `false` for a cell that is not editable or a row on another page; `commitCellEdit()` commits as Enter does and returns whether the edit closed; `cancelCellEdit()` closes it as Escape does; `getCellEdit()` returns the `CellEditState`.

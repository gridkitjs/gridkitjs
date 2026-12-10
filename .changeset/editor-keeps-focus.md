---
"@gridkitjs/dom": minor
"@gridkitjs/react": patch
---

`GridFocusOptions` takes `keepsFocus(element)`: focus on an element inside a cell that it accepts stays there when `focusDrawnCell` draws a move to that cell, as focus on a control already did. `DataGrid` passes it for its cell editors, so an `editTemplate` that focuses a plain element with a `tabindex` (a `<div tabIndex={0}>` stepped through with the arrows) keeps focus when Tab or the ref opens it, where the grid used to take focus back to the cell and commit the edit.

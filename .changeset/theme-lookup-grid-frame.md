---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `.gridkit-forms-lookup-grid-frame`, the element around a
lookup's picker and dropdown grids, which fills the dialog or the dropdown
and passes the room on to the grid. The rules that sized the grid's
`.gridkit-data-grid-viewport` as a direct child of
`.gridkit-forms-lookup-grid` and `.gridkit-forms-lookup-dropdown-content`
now target it inside the frame.

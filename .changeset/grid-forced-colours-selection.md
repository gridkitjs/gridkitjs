---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

In forced colours, a `DataGrid`'s selected rows, cells and column headers
are drawn in the system's `Highlight` and `HighlightText`, hovered or not,
pinned cells included. Before, the grid's selected fill was dropped with the
other colours, and a selected row looked like any other. The lookup's grids
use this rule in place of the one `forms.css` had for their chosen rows.

---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

In forced colours, the rows chosen in a lookup's picker dialog and dropdown
grid are marked with the system's selection colours, as a list's chosen
option is. Before, the grid's own selected fill was dropped with the other
colours, and a chosen row looked like any other.

---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

`forms.css` stops a time picker's columns and a calendar's year list from
scrolling sideways. Where scrollbars take room, as they do on Windows, the
vertical scrollbar squeezed the options and the list grew a horizontal
scrollbar under them. The lists now scroll only up and down, with room kept
for the scrollbar beside the options (`scrollbar-gutter: stable`).

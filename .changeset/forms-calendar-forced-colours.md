---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

Under forced colours, a calendar's chosen day and a range's two ends draw in
the system's `Highlight` and `HighlightText`, as the days between the ends
already did, instead of keeping the accent fill of
`--gridkit-forms-picker-selected-bg`; a chosen today drops the accent rings
and keeps its outline.

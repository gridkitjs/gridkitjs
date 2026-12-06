---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

A calendar's chosen day, and a range's two ends, are filled with a shade of
the accent under light text, through two new tokens:
`--gridkit-forms-calendar-selected-bg` (by default the accent made darker
in light mode, so its text passes WCAG AA in every preset, and the accent
in dark mode) and `--gridkit-forms-calendar-selected-fg` (the accent's
text colour). They used to take `--gridkit-selected-strong` in bold; the
text is now in normal weight. Today's ring and the focus outline on a
chosen day are drawn in its text colour, so they stay visible on the fill.
Months, years, periods and time options keep the strong selected colour.

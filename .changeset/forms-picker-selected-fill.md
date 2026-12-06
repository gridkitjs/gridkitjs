---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

What a picker has chosen is filled with a shade of the accent under light
text: a calendar's chosen day and a range's two ends, the chosen month and
year in its month view, the chosen period in a period picker and the
chosen option in each time column. Two new tokens set the look:
`--gridkit-forms-picker-selected-bg` (by default the accent made darker in
light mode, so its text passes WCAG AA in every preset, and the accent in
dark mode) and `--gridkit-forms-picker-selected-fg` (the accent's text
colour). They used to take `--gridkit-selected-strong` in bold; the text is
now in normal weight. Today's ring and the focus outline on a chosen day or
period are drawn in its text colour, so they stay visible on the fill.

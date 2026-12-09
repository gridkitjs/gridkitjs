---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

The default light accent, `--gridkit-accent-light`, is a little darker:
`oklch(0.56 0.17 255)` where it was `oklch(0.6 0.17 255)`. Text in
`--gridkit-accent-fg` on the accent (a `bg-gridkit-accent
text-gridkit-accent-fg` button) measured 3.99:1 and failed WCAG AA's 4.5:1
for body text; it now measures 4.71:1. The error, warning and success colours,
which take the accent's lightness, darken with it. Every preset keeps
`accent-fg` on `accent` at 4.5:1 in both modes (7:1 for High contrast).

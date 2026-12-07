---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

The focused segment of a date, time or period field reads at AA contrast in
the light scheme: `--gridkit-forms-segment-active-bg` now defaults to a
shade of the accent, `oklch(from var(--gridkit-accent-light) calc(l - 0.06)
c h)`, the fill a picker's chosen day uses, where it was the accent itself
(3.99:1 against its text in the default preset). The dark default is
unchanged. The default preset's file lists the new value.

---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` declares its 25 `--gridkit-forms-*` tokens on `:where(:root)`
at their defaults, where its rules used to read them with a fallback, and
`tokens.json` lists them in a new `forms` group, after `details`; the
schema stays at version 1. They cover the control heights at each density,
the control's padding, background and border, the stepper's width, the
range gap, the date segments' focus and placeholder colours, the masked
field's monospace font, the calendar's cell size and range colour, the
checkbox's and switch's sizes and the switch's track, the label column and
the floating label's timing, the form's row and column gaps, the section
title's size and weight, and the touch target size. Each colour is a
`-light`/`-dark` pair like the palette's, registered as a Tailwind colour
(`bg-gridkit-forms-control-bg`), and `presets/default.css` lists every one.
The defaults are the values the rules fell back to, so nothing looks
different, with one exception: a `FormSection` outside a `Form` now takes
`--gridkit-font-size` itself, as a form does, so text placed directly in it
follows that size rather than the page's.

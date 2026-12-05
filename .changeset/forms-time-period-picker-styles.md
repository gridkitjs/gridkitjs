---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the forms packages' time columns and period picker. A
time input's popup (`gridkit-forms-time-popup`) sets its columns
(`gridkit-forms-time-columns`) side by side, each
`gridkit-forms-time-column` a list seven options high that scrolls on its
own; a `gridkit-forms-time-option` takes the strong selected colour in bold
while chosen (`is-selected`), as a chosen day does, and fades when out of
range (`is-disabled`). A date-time input's popup sets the columns beside its
calendar (`gridkit-forms-date-time-picker`), wrapping below it on a narrow
page. A picker's buttons ("Now", "Done") sit at its end in
`gridkit-forms-picker-footer`, each a `gridkit-forms-picker-action` with a
line round it. A period input's picker (`gridkit-forms-period-picker`) has
the calendar's header look for its year and buttons and a grid of periods,
three to a row or two for quarters (`is-two-columns`), each chosen, today's
and out-of-range state drawn as a calendar day's; a fiscal month's calendar
month (`gridkit-forms-period-picker-hint`) is muted. Under forced colours
the chosen option is `Highlight`, today's period outlined and disabled ones
`GrayText`; on a touch screen options and buttons are at least 44px tall.

---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the forms packages' calendars (`gridkit-forms-calendar`,
`gridkit-forms-range-calendar`): each month's header with its previous and
next buttons around the title, and a grid of six weeks whose cells are
squares of `--gridkit-forms-calendar-cell-size` (2.25rem by default), at
least the minimum target size on a touch screen. The chosen day and a
range's ends take the strong selected colour in bold, the days between them
`--gridkit-forms-calendar-range-bg` (the selected colour by default), and a
range still being picked shows lighter. Today is ringed in the accent;
other months' days and days that cannot be chosen are muted. The month view
lays a year's months out three to a row above a scrolling list of years. A
range calendar sets its months side by side. The arrows of the month
buttons follow `dir`, and under forced colours chosen days draw in
`Highlight`, today is outlined and unavailable days are `GrayText`.

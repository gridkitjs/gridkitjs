---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the forms packages' segmented date, time and date-time
inputs (`gridkit-forms-date-input`, `gridkit-forms-time-input`,
`gridkit-forms-date-time-input`) in the box every text input shares. The
segments (`gridkit-forms-segment`, with a state per segment such as
`is-month` or `is-day-period`) sit in a row (`gridkit-forms-segments`), each
as wide as its text, in tabular figures, with the literals between them
(`gridkit-forms-segment-literal`) kept as written; runs of segments that
read left to right (`gridkit-forms-segment-run`) keep their order in a
right-to-left field. The focused segment takes the accent, or
`--gridkit-forms-segment-active-bg` and `--gridkit-forms-segment-active-fg`
when set, and an empty one shows its placeholder in the muted colour, or
`--gridkit-forms-segment-placeholder-color`. The box for shortcuts
(`gridkit-forms-date-text`) takes the segments' place while it shows. A
resting floating label hides the literals until it rises; under forced
colours the focused segment draws in `Highlight`, and on a touch screen
each segment is at least the minimum target's height.

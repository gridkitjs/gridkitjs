---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `TimeRangeInput` (`gridkit-forms-time-range-input`) as
it styles the other ranges typed in segments, with the "+1" after an end on
the next day (`gridkit-forms-range-next-day`) muted as the span is. A rule
held as a range's value shows its name as a chip at the box's start
(`gridkit-forms-range-rule`). A range's presets (`gridkit-forms-presets`,
each a `gridkit-forms-preset`) sit before the calendar, no taller than its
six weeks, or alone in their own popup (`gridkit-forms-presets-button`,
`gridkit-forms-presets-popup`) where there is no calendar.

A date, date-time or time range in a box too narrow for both ends no longer
cuts its segments off: the ends keep their width, and the end, the span or
the buttons wrap to a line of their own as the box grows. The buttons keep
to the end of their line. In forced colours the "+1" and the rule chip's
border are drawn in the text colour.

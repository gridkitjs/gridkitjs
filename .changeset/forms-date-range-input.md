---
"@gridkitjs/forms": minor
---

Adds `DateRangeInput`, a range of days typed as two segmented dates under
one label, or picked on a range calendar in a popup (the calendar button,
or F4 in a segment), named "Choose dates", showing two months
where there is room. Its value is a `DateRange` stored half-open: 2 to 9
November shows `11/02/2026` – `11/09/2026` and is
`{ start: "2026-11-02", end: "2026-11-10" }` (`bounds="[]"` stores the
last day itself). Either end can be left open (`null`); an end typed before
its start is swapped, or refused with `reversed="error"`; `min`, `max` and
`isDateDisabled` bound both ends, `minSpan` and `maxSpan` (a `DurationLike`
such as `{ days: 30 }`) the span, which `showSpan` writes after the end
("8 days"). Tab moves from the start to the end with no commit, and the
input commits once, as focus leaves it or on a pick. Every event carries
`DateRangeDetails`: `changedEnd`, the `span` in days, each end's text and
date details, and `rule` and `resolved` for a value given as a rule. A
plain form submits `<name>.start` and `<name>.end`. The types
`DateRangeInputProps`, `DateRangeValue`, `DateRangeDetails`, `RangeShape`,
`SegmentedRangeProps` and `SegmentedRangeDetails` are exported, and
`RangeValue`, `RelativeRange`, `RelativeDateRule` and `DurationLike` are
re-exported from forms-core.

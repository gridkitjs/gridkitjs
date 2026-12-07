---
"@gridkitjs/forms": minor
---

Adds `TimeRangeInput`, a range of times of day typed as two segmented
times under one label. Its value is a `TimeRange`,
`{ start, end, overnight }`, the end stored as shown: 09:00 to 17:00 is
`{ start: "09:00", end: "17:00", overnight: false }`. With `overnight`, an
end before its start (or at 00:00) is on the next day: 22:00 to 06:00 is
`{ start: "22:00", end: "06:00", overnight: true }`, shown with a "+1"
after the end that screen readers hear as "next day"; without it the ends
are swapped, or refused with `reversed="error"`. Equal ends are refused
unless `allowEmpty`; `min` and `max` bound each end to a window of the day;
`minuteStep` steps the minutes; `minSpan`, `maxSpan` and `showSpan` take
the span in minutes. Every event carries `TimeRangeDetails`. A plain form
submits `<name>.start`, `<name>.end` and `<name>.overnight`. The types
`TimeRangeInputProps` and `TimeRangeDetails` are exported, and `TimeRange`
and `OvernightFlags` are re-exported from forms-core.

---
"@gridkitjs/forms": minor
---

Adds `DateTimeRangeInput`, a range of dates with times typed as two
segmented date-times under one label, or picked as days on the same range
calendar popup as `DateRangeInput`. Its value is wall clocks
(`PlainDateTime`), or with `valueType="instant"` exact moments typed in
`timeZone`; the end shown is the end stored. Days picked start at
`defaultTimes.start` on the first day and end at `defaultTimes.end` on the
day after the last (midnight to midnight by default), and a date typed
with its time left empty takes the same times. Both ends share the input's
one zone, which measures the span, so 29 March picked alone in
Europe/Berlin spans 23 hours. `min` and `max` are of the input's own value
type, `disambiguation` reads a wall clock in a skipped or repeated hour,
and the range props (`bounds`, `reversed`, `allowEmpty`, `minSpan`,
`maxSpan`, `showSpan`) work as on `DateRangeInput`, the span in
milliseconds and written in hours and minutes ("23 hr"). An app that
stores an inclusive end rewrites it in `onBeforeChange`, and the end
shows the rewrite. The types `DateTimeRangeInputProps`,
`DateTimeRangeValue` and `DateTimeRangeDetails` are exported, and
`DefaultTimes` is re-exported from forms-core.

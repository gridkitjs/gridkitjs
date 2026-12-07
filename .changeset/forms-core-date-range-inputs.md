---
"@gridkitjs/forms-core": minor
---

Adds what the date range inputs need. `formatDateTimeRange(range, options)`
writes two wall clocks as one range through `formatRange`, the end as
stored ("Mar 29, 2026, 12:00 AM – Mar 30, 2026, 12:00 AM"), and
`formatInstantRange(range, timeZone, options)` writes two moments in their
zone; an open end reads "from …" or "up to …". `shownEndsRule(kind, rule,
bounds, context)` runs a check of one value on the ends a range shows, so a
half-open date range is checked on its last day rather than the day after
it, and `resolvedRule(kind, rule, context)` runs a check of fixed ends on a
value that may be a rule, resolving it first. The new message
`chooseDateRange` ("Choose dates") names a date range input's calendar
button and popup.

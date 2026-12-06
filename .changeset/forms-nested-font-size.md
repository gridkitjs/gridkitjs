---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

Under a relative `--gridkit-font-size`, such as a preset's `0.875em`, a
`DateInput`, `TimeInput`, `DateTimeInput`, `PeriodInput`, `Calendar` or
`RangeCalendar` inside a field or a form keeps the size it inherits, as the
other inputs do, rather than shrinking it a second time, and the months of a
`RangeCalendar` stay the size of the calendar around them.

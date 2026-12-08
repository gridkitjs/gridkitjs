---
"@gridkitjs/core": minor
---

Breaking: a date string without a time, such as `"2026-03-01"`, now reads as
that day at local midnight wherever the grid reads dates: cells of a `date`,
`dateTime` or `time` column when sorting, grouping, filtering and listing
checklist values, and operands of an operator filter set in code. It read as
midnight UTC, which falls on the day before west of UTC and never equalled a
day typed into the filter menu.

**Before:** `{ kind: "operator", columnId: "due", operator: "eq", value: "2026-03-01" }`
matched cells at 00:00 UTC.

**After:** it matches the cells for 1 March in the user's zone, as choosing
1 March in the filter menu does.

**To keep an exact moment,** pass a `Date` or an ISO string with an offset
(`"2026-03-01T00:00:00Z"`). Saved state is unaffected: it stores dates with a
time and a `Z`.

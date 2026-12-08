---
"@gridkitjs/core": minor
---

Breaking: a date string in a `date`, `dateTime` or `time` column, such as
`"2026-03-01"` or `"2026-03-01T09:30:00Z"`, is now formatted like a `Date`
when the column has a `format` or the grid a `locale`: in cells, group
headers, checklist values and exports' formatted text. A day without a time
is that local day. Without a `format` or a `locale`, and in columns of other
types, strings still print as they are.

**Before:** `"2026-03-01"` with `locale="de-DE"` showed `2026-03-01`.

**After:** `"1.3.2026"`.

To keep the string as it is, give the column
`valueFormatter: (value) => String(value ?? "")`.

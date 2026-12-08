---
"@gridkitjs/react": minor
---

Breaking: the filter menu's value boxes are forms inputs that read and show
values as the grid's `locale` writes them: a `NumberInput` with the column's
currency and digits ("12,5" in German; a percent box shows 25 for 0.25; no
exponents), a `DateInput` or `DateTimeInput` in the locale's order (a
date-and-time in the column's `format.timeZone`), a `TextInput`, and a
`Select` for true or false and for Equals or Does not equal on a column with
`options`, listing its labels. Text a box can't read keeps the menu open with
the box's own message ("Complete the date"); a value left out still shows
the message under the conditions. The date inputs load apart from the grid,
the first time a date column's menu opens. An app's `Form` around the grid
neither collects the boxes nor makes them read-only.

**Before:** `.gridkit-filter-menu-value` was the `<input>` or `<select>`,
marked `[aria-invalid="true"]`; a test filled it in a fixed format,
`getByLabel("Value").fill("12.5")` or `fill("2026-03-01")`, and picked a
boolean with `selectOption("true")`.

**After:** `.gridkit-filter-menu-value` is the input's root `<div>`, an
invalid box `.gridkit-forms-control.is-error` with `aria-invalid` on the
control inside; type the value as a user in that locale would
(`fill("12,5")` under `locale="de-DE"`), type a date into its segments
(`3/1/2026`), and pick from a select by opening it and clicking the option.

**To migrate,** find a box by its role and name (`spinbutton`, a `group` of
date segments, or a `combobox` named "Value", "From" or "To"), type values
in the grid's locale, and style the boxes through the forms classes
(`.gridkit-filter-menu .gridkit-forms-control`).

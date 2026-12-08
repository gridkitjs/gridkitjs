---
"@gridkitjs/react": minor
---

Breaking: the pager's page size is a forms `Select`, a select-only combobox
named "Rows per page" by the label after it, with the same sizes. The arrows,
Enter and Space open its list; picking a size changes the page size as
before.

**Before:** a native `<select>` inside `label.gridkit-grid-pager-page-size`;
`getByRole("combobox", { name: "Rows per page" }).selectOption("50")`.

**After:** a combobox button in `div.gridkit-grid-pager-page-size`, named by
`.gridkit-grid-pager-page-size-label`, which now has an `id`; click it, then
the option: `getByRole("option", { name: "50" })`.

**To migrate,** pick a size by opening the combobox and choosing its option,
and style the box through the forms classes (`.gridkit-forms-select`,
`.gridkit-forms-control`) rather than `.gridkit-grid-pager-page-size select`.

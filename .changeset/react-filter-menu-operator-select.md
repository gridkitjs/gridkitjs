---
"@gridkitjs/react": minor
---

Breaking: a filter menu condition's operator is a forms `Select`, a
select-only combobox named "Operator" listing the same operators in the
column type's words. Its list opens above the menu; Enter, Space or
ArrowDown on it opens the list and Enter picks from it, where Enter on the
native select applied the menu. Enter in a value box still applies.

**Before:** `select.gridkit-filter-menu-operator`;
`getByLabel("Operator").selectOption("gt")`, and Enter on it applied the
menu.

**After:** `.gridkit-filter-menu-operator` is the select's root `<div>`, the
`combobox` button inside it; click it, then the option:
`getByRole("combobox", { name: "Operator" }).click()`, then
`getByRole("option", { name: "Greater than" }).click()`.

**To migrate,** pick an operator by opening the combobox and choosing its
option, read the chosen one from the combobox's text rather than its
`value`, and style the box through the forms classes
(`.gridkit-filter-menu .gridkit-forms-select`).

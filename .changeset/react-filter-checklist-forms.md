---
"@gridkitjs/react": minor
---

Breaking: the excel editor of the filter menu draws its search box, "Select
all" and checklist with forms inputs. The checklist is a forms `ListBox`:
one tab stop, the arrows, Home, End, PageUp, PageDown and type-ahead to
move, Space or a click to check or uncheck, Enter to apply. Past a hundred
values it draws only those in view. The search box is a forms
`SearchInput`, with a clear button, and "Select all" a forms `Checkbox`,
still `.gridkit-filter-menu-select-all` and still a checkbox. Roles, names
and `aria-checked` are unchanged.

**Before:** `.gridkit-filter-menu-checklist[role="listbox"]` held
`.gridkit-filter-menu-option` items with `data-gridkit-checklist-item` and
`data-gridkit-checklist-index`, each with a `.gridkit-filter-menu-option-check`;
`.gridkit-filter-menu-search` was the `<input>`. Every value carried
`aria-setsize` and `aria-posinset`.

**After:** `.gridkit-filter-menu-checklist` is the list box's root, with the
`listbox` inside it; each value is a `.gridkit-forms-option` with
`data-gridkit-forms-row` and a `.gridkit-forms-option-check`, holding
`.gridkit-filter-menu-option-label` and `.gridkit-filter-menu-option-count`.
`.gridkit-filter-menu-search` is the search box's root `<div>`, the
`<input>` inside it. `aria-setsize` and `aria-posinset` are on the values
of a list past a hundred, the ones it draws a window of.

**To migrate,** find the values by their `option` role in the `listbox`
named "Values" and the search box by its `searchbox` role, and style the
values through the forms classes
(`.gridkit-filter-menu-checklist .gridkit-forms-option`).

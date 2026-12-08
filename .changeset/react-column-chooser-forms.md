---
"@gridkitjs/react": minor
---

Breaking: the column chooser draws its search box, "Show all" and columns
with forms inputs. The columns are one forms `ListBox`: one tab stop, the
arrows, Home, End and type-ahead to move (passing over a column that cannot
be hidden), Space to show or hide. Each column is a `role="option"` checked
by `aria-checked`, not a checkbox. The search box is a forms `SearchInput`,
and "Show all" a forms `Checkbox`, still `.gridkit-column-chooser-all` and
still a checkbox.

**Before:** `getByRole("checkbox", { name: "Price" })`,
`input.gridkit-column-chooser-search`, `.gridkit-column-chooser-list li`,
`.gridkit-column-chooser-option`.

**After:** `getByRole("option", { name: "Price" })`,
`div.gridkit-column-chooser-search` (the search box's root, the
`<input>` inside it), `.gridkit-column-chooser-list .gridkit-forms-option`;
`.gridkit-column-chooser-option` is gone.

**To migrate,** find a column by its option role, the search box by its
`searchbox` role, and style the list through the forms classes
(`.gridkit-forms-option`, `.gridkit-forms-checkbox`).

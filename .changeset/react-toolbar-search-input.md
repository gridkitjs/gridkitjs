---
"@gridkitjs/react": minor
---

Breaking: the toolbar's search box is a forms `SearchInput`, with a search
icon and a clear button. Typing, Enter, Escape and the announcement work as
before.

**Before:** `input.gridkit-toolbar-search[data-gridkit-toolbar-item]`, with
the item's `itemAttributes` on it.

**After:** `div.gridkit-toolbar-search[data-gridkit-toolbar-item]` around the
forms box; the `<input>` inside keeps the item's `itemAttributes`.

**To migrate,** select the input by its role (`getByRole("searchbox", { name:
"Search" })`) or by its `itemAttributes`, and style the box through the forms
classes (`.gridkit-forms-search-input`, `.gridkit-forms-control`) or the
`--gridkit-forms-control-*` tokens.

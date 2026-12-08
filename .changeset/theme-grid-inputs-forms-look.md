---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

Breaking: the grid's inputs are drawn by the forms stylesheet, with borders
at about 3:1 contrast, 32px controls, the forms focus ring and states. The
grid's own rules for those boxes are gone: the toolbar's search box, the
column chooser's search box, checkboxes and list, the pager's page-size
select, and the filter menu's operator, value boxes (with the red border of
one marked `[aria-invalid="true"]`) and And/Or radios.
`.gridkit-toolbar-search` keeps only its width, `.gridkit-column-chooser-list`
only its height (`--gridkit-column-chooser-max-height`), and
`.gridkit-column-chooser-option` and `.gridkit-filter-menu-combinator-option`
are gone.

**Before:** an override such as `.gridkit-toolbar-search { border-color: … }`,
`.gridkit-column-chooser-option:hover { … }` or
`.gridkit-grid-pager-page-size select { … }` restyled the box or the row, and
`.gridkit-filter-menu-operator { … }` the operator's native select, and
`.gridkit-filter-menu-value[aria-invalid="true"] { … }` a value box marked
invalid.

**After:** `.gridkit-toolbar-search` and `.gridkit-filter-menu-value` reach the
`<div>` around the box, not the box, and the others nothing; an invalid
value box is `.gridkit-forms-control.is-error`.

**To migrate,** set the `--gridkit-forms-control-*` tokens, or style the
`gridkit-forms-*` classes (`.gridkit-toolbar .gridkit-forms-control`,
`.gridkit-column-chooser .gridkit-forms-option`,
`.gridkit-grid-pager-page-size .gridkit-forms-control`,
`.gridkit-filter-menu .gridkit-forms-control`).

---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

Breaking: the grid's inputs are drawn by the forms stylesheet, with borders
at about 3:1 contrast, 32px controls, the forms focus ring and states. The
grid's own rules for those boxes are gone: the toolbar's search box.
`.gridkit-toolbar-search` keeps only its width.

**Before:** an override such as `.gridkit-toolbar-search { border-color: … }`
restyled the search box.

**After:** it reaches the `<div>` around the box, not the box.

**To migrate,** set the `--gridkit-forms-control-*` tokens, or style the
`gridkit-forms-*` classes (`.gridkit-toolbar .gridkit-forms-control`).

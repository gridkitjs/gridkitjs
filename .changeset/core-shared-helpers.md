---
"@gridkitjs/core": patch
---

`WritingDirection`, `inlineStep`, `visibleRange`, `RowHeights`,
`VisibleRange` and `typeaheadIndex` are now defined in the new
`@gridkitjs/forms-core` package, which `@gridkitjs/core` depends on, so the
grid and the forms share one copy. `@gridkitjs/core/renderer` still exports
every one of them under the same name, so no import changes.

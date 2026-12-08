---
"@gridkitjs/dom": minor
---

`attachChecklist`, re-exported from `@gridkitjs/forms-dom` with its
`ChecklistOptions` and `AttachedChecklist` types, is deprecated: the grid's
filter checklist is a forms `ListBox` now, and no part of GridKit calls it.
It keeps working, and stays exported until the grid's next major.

**Before:** `attachChecklist(list, { onToggle, scrollToIndex })` from
`@gridkitjs/dom`.

**After:** a forms `ListBox` with `multiple` from `@gridkitjs/forms`.

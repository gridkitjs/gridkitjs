---
"@gridkitjs/forms-dom": minor
---

`attachChecklist`, with its `ChecklistOptions` and `AttachedChecklist`
types, is deprecated: a forms `ListBox` with `multiple` draws a checklist,
with type-ahead and its own virtualizer. It keeps working unchanged.

**Before:** `attachChecklist(list, { onToggle, scrollToIndex })` over a
`role="listbox"` you draw and virtualize yourself.

**After:** `<ListBox multiple options={…} value={…} onChange={…} />` from
`@gridkitjs/forms`, or `attachListbox` for a list you draw yourself.

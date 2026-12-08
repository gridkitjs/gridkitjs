---
"@gridkitjs/react": minor
---

Breaking: the grid's own inputs take the text they draw themselves (a clear
button's name, a list's status lines) from the forms messages, not from the
grid's `messages`. Their names and placeholders are still grid messages.

**Before:** every string the grid showed was a `GridMessages` key.

**After:** the search boxes, the column chooser's list and the pager's
page-size select are forms inputs, whose own text is `FormsMessages`.

**To migrate,** an app that translates `messages` also passes the forms
strings: wrap the grid in `<FormsProvider messages={...}>` from
`@gridkitjs/forms`, installed at the version `@gridkitjs/react` depends on.

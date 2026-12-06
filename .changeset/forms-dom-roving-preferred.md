---
"@gridkitjs/forms-dom": minor
---

`attachRovingFocus` takes an optional `preferred` selector, the stop that
is the tab stop while focus is outside the root (a radio group's checked
radio), and keeps the tab stop current as stops are disabled or chosen,
not only as they come and go. Before, a stop disabled in place kept the
tab stop. Focus given to the root itself goes on to the tab stop.

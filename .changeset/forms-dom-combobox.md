---
"@gridkitjs/forms-dom": minor
---

Adds `attachCombobox`, the behaviour of a combobox whose popup holds a
listbox, for a text box or a select-only button: its keys open the popup
(with a `PopupOpenReason`), move the list's active option through
`attachListbox` and choose, Escape and Tab ask to close it, and focus stays
in the control. It writes `aria-expanded`, `aria-controls` and
`aria-activedescendant`, and listens in the capture phase so that the keys
it takes never reach `attachTextInput`.

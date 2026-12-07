---
"@gridkitjs/forms-dom": minor
---

`attachCombobox` leaves the popup open when focus moves from the control
into the popup's `panel`, as a popup that takes focus itself (a grid of
rows) needs. Focus moving anywhere else still closes it with `"blur"`.

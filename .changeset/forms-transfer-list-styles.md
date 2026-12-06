---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `TransferList` (`gridkit-forms-transfer-list`): its two
lists drawn as list boxes under their titles and counts, with the icon
buttons between them (`-action`) drawn as a toggle group's, and the order
buttons under the chosen list. The root is a size container, so below a
width of 30rem the lists stack and the buttons lie in a row between them,
their arrows turned to point down and up; in a right-to-left page they
point the other way. While a row is dragged it fades (`is-dragging`) and a
line in the accent marks where it would land (`is-drop-before`,
`is-drop-after`), drawn in `Highlight` in forced colours. Under a coarse
pointer each button is at least the minimum target size.

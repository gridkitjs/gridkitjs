---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles a field's help. `gridkit-forms-field-label-row` sets the
label and its help button on one line, and holds the button alone at the
inline end above a floating label. The button
(`gridkit-forms-field-help-button`) is a question mark in the muted colour,
the body colour on hover and the accent while its panel shows (`is-open`),
with its own focus ring, and at least the forms' minimum target size on a
touch screen. The panel (`gridkit-forms-field-help`) is drawn in the
document's body as a picker popup is, on the surface with a line round it
and the overlay shadow, its text in the hint size and at most 20rem wide,
pinned to its field's colour scheme by `is-light` or `is-dark`; under forced
colours it keeps its edge.

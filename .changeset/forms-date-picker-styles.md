---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the forms packages' picker popups. The button that opens
one (`gridkit-forms-picker-button`, with `gridkit-forms-calendar-button` on a
date input) sits in the box after the segments like the clear button: a
muted icon, the body colour on hover, its own focus ring, the accent while
its popup is open (`is-open`), and at least the minimum target size on a
touch screen. The popup (`gridkit-forms-picker-popup`, with
`gridkit-forms-calendar-popup` around a date input's calendar) is a panel on
the surface colour with a line round it, the grid's overlay shadow and a
`z-index` of 50, and keeps its border under forced colours. Drawn in the
document's body, away from a `gridkit-light` or `gridkit-dark` wrapper, it is
pinned to its field's palette by `is-light` or `is-dark`. `forms.css` now
declares `--gridkit-overlay-shadow` and `--gridkit-overlay-shadow-color` with
the defaults `styles.css` gives them, so the shadow works without the grid's
stylesheet.

---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the forms packages' `Select`. Its control fills the box
like a text control's, with the box's focus ring: a button showing the
chosen label on one line, cut with an ellipsis, or the placeholder in the
muted colour, with a chevron at its end that takes the accent while the
list is open, or a search box with a chevron button
(`gridkit-forms-choice-button`) styled like the clear button. The popup
(`gridkit-forms-select-popup`) is at least as wide as the field and grows
to fit its options up to `--gridkit-forms-popup-max-width`, its list
scrolling past `--gridkit-forms-popup-max-height`. Options take
`--gridkit-forms-option-padding-x` and `--gridkit-forms-option-padding-y`
(halved at compact density, one and a half times at comfortable), the
active one `--gridkit-forms-option-active-bg`, the chosen one a tick in the
accent; group headers are small muted text, multi-column options line up
under a header row that stays at the top as the list scrolls, and the part
of a label that matches a search is drawn in
`--gridkit-forms-match-font-weight` on `--gridkit-forms-match-bg`. Under
forced colours the active option takes the system's highlight; on a touch
screen options are at least the minimum target high.

The seven tokens are new, in the `forms` group, and `forms.css` now
declares `--gridkit-group-font-weight` with the default `styles.css` gives
it.

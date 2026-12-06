---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles a multiple `Select`'s chips (`gridkit-forms-chips`,
`gridkit-forms-chip` with its label and remove button, and
`gridkit-forms-chips-more` for the "+3" after them): kept to one line while
`is-collapsed`, the chips past the ones that fit (`is-overflow`) laid out
but unseen, and wrapping otherwise. Three tokens set them:
`--gridkit-forms-chip-bg` (the muted surface by default),
`--gridkit-forms-chip-radius` and `--gridkit-forms-chip-gap`. A chip's
remove button is at least the minimum target size on a touch screen.

An option list styles the rows that act (`is-action` with `is-select-all`,
`is-create` or `is-retry`), fades older options shown while newer ones load
(`is-stale`), and its status line marks `is-loading`, `is-error` and
`is-hint`. A chosen option whose label is loading is muted
(`is-resolving`), and one its source no longer has is struck through
(`is-missing`).

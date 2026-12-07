---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `FileInput` (`gridkit-forms-file-input`): a drop zone with
a dashed border, filled while files are dragged over it and taking the
colour of the field's most serious message, above the list of files, each a
row with its picture or icon, its name over its size and upload status, a
progress bar (a sliding one while the progress is not known) and its "Try
again" and remove buttons. Four new tokens tune it:
`--gridkit-forms-drop-zone-border`, `--gridkit-forms-drop-zone-active-bg`,
`--gridkit-forms-file-preview-size` and `--gridkit-forms-progress-height`.
In forced colours the zone keeps a dashed border and the bar is drawn in the
system's highlight; with reduced motion an unknown progress is a still,
striped bar; under a coarse pointer the buttons are at least the minimum
target size.

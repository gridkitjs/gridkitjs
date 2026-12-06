---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `ChoiceGroup` (`gridkit-forms-choice-group` and its
options, plain, as cards or as buttons), `ListBox`
(`gridkit-forms-list-box`, its search box and its list, drawn as a text
box is) and `ToggleGroup` (`gridkit-forms-toggle-group` and its buttons,
or one segmented track that wraps when zoomed in), in every density,
severity and state, in forced colours and under a coarse pointer. A
pressed toggle's border is doubled by a ring inside it, so its state
shows beyond colour and it keeps its width. A pressed button's
description takes its label's colour, which keeps its contrast on the
pressed fill.

New tokens: `--gridkit-forms-list-box-height`,
`--gridkit-forms-card-padding`, and the colours
`--gridkit-forms-card-selected-bg`, `--gridkit-forms-card-selected-border`,
`--gridkit-forms-toggle-pressed-bg`, `--gridkit-forms-toggle-pressed-border`
and `--gridkit-forms-segmented-bg`.

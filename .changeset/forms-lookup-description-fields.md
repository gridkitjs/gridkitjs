---
"@gridkitjs/forms": minor
---

`LookupBase` in `@gridkitjs/forms/renderer` takes `descriptionAppearance`:
`"text"`, the default, draws the description fields as before, a muted
label over plain text; `"field"` draws each as a read-only box like the
code's, labelled as the form's fields are, and marks the root
`is-description-field`. The renderer entry exports its type,
`LookupDescriptionAppearance`. The fields stay read-only text, never
focused.

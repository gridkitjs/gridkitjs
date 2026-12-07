---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles the lookup input (`gridkit-forms-lookup`): the code box
(`gridkit-forms-lookup-code`) with its focus ring and placeholder as a text
box's, the suggestions popup (`gridkit-forms-lookup-popup`) and its density
as a select's, and the read-only description fields
(`gridkit-forms-lookup-descriptions`, each `gridkit-forms-lookup-description`
with its `-label` and `-value`) beside the code, wrapping under it when the
row runs out of room. The new token
`--gridkit-forms-lookup-description-min-width` (default `6rem`) sets how
narrow a description gets before the fields wrap.

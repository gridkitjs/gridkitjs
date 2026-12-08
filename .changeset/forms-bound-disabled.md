---
"@gridkitjs/forms": minor
---

`useFieldBinding` leaves `disabled` out of the `BoundInputProps` it returns
when the library gives none, so an input's own `disabled` set before the
spread stays: `<TextInput disabled {...props} />` is disabled. `disabled` on
`BoundInputProps` is optional (`disabled?: boolean`) where it was always
present as `boolean | undefined`.

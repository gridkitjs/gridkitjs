---
"@gridkitjs/forms": minor
---

`LookupPickerSlot`, what `LookupBase`'s `picker.renderContent` is given in
`@gridkitjs/forms/renderer`, gains `strings` (the lookup's messages, for the
content's own states, such as a failed load and its Retry) and `locale`
(the lookup's locale, to fold the text the content matches its records
against).

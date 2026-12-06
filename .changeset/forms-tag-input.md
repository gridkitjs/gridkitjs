---
"@gridkitjs/forms": minor
---

Add `TagInput`, a text box that turns what is typed into tags shown as chips, such as e-mail recipients. Its value is the list of tags. Enter or a separator (`separators`, a comma by default) ends a tag, a paste holding separators or line breaks becomes several, and `addOnBlur` keeps the text left on leaving. `validateTag` checks each tag, and `invalidTags` keeps a refused one marked (`"mark"`, the default: the chip takes `is-invalid` and the field holds an error naming it) or leaves it as text (`"refuse"`); `allowDuplicates`, `parseTag` and `maxCount` shape what is accepted, and `options` or a `source` suggest tags. Its events carry `TagDetails` (`added`, `removed`, `invalid`, `pending`), and it renders `gridkit-forms-tag-input`, `gridkit-forms-tag-input-control` and `gridkit-forms-tag-input-popup`.

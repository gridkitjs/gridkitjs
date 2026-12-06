---
"@gridkitjs/forms": minor
---

`Select`'s "no longer available" warning, for a value whose option the
source no longer has, shows with the field's other messages, when
`showMessages` says: by default once the field is left or its form
submitted, where it showed at once before. Under `showMessages="always"`
it shows at once. A `TagInput`'s reason for refusing a tag still shows
as the tag is refused, whatever `showMessages` says.

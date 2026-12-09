---
"@gridkitjs/forms": patch
"@gridkitjs/forms-dom": patch
---

A `NumberInput`, `PercentInput` or any other input built on `useFieldInput`
writes its value again when the locale of its `FormsProvider`, `FormsScope`,
form or `Field` changes. Before, a mounted field kept the text of the old
locale ("239,00" after switching from `de-DE` to `en-US`) until its value
changed; now it shows "239.00" at once. Text being typed stays as typed, and
the next commit writes it in the new locale.

`attachTextInput`'s `refresh()` writes nothing while the pipeline is
inserting text of its own, which the field has not read yet, so a renderer
can call it on every render.

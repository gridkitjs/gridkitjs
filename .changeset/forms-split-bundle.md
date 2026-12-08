---
"@gridkitjs/forms": patch
---

The bundle is split by component: each component an app imports lives in
modules of its own, beside chunks of what they share. A bundler that splits
an app's code can then leave a lazily loaded input out of the chunks the
page loads first; before, every component sat in one module, so loading one
input lazily, such as the grid's date inputs with their calendar, still put
its code in the first chunk. Imports and tree-shaking are unchanged.

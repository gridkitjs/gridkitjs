---
"@gridkitjs/forms": minor
---

`useFieldBinding` runs warning rules. `BindingOptions` takes `warn`, the
field's `WarningRule`s, and `warnOn` (`"commit"` by default, or `"change"`),
and `FieldBindingOptions` takes the adapter's `warnings` store and `values`,
a function returning the library's values for the rules' `context.values`.
The warnings join the input's `message` with the `warning` severity, never
reach the library, clear when the library resets the field and go with the
field when it leaves the page. `warningStoreFor(key)` gives one store per
library form, keyed by an object the library keeps for the form's lifetime.
`BindingOptions` and `FieldBindingOptions` take the form's values type as a
second, optional type parameter.

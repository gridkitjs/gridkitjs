---
"@gridkitjs/forms": minor
---

Add `DefinedField`, a form field drawn from a `FieldDefinition`, the same
definition a grid column spreads. It draws a `Field` with the definition's
`label` around the input its `type` picks: a `TextInput` for `"string"` or
no type, a `NumberInput` for `"number"`, `"decimal"` and `"currency"`
(the currency and digits from `format`), a `PercentInput` for `"percent"`,
a `DateInput` for `"date"`, a `DateTimeInput` holding an instant for
`"dateTime"` and `"time"`, a `Checkbox` for `"boolean"`, and a select-only
`Select` for a definition with `options`. `required` and `validate` refuse
values as they do in a grid, and `valueParser` and `valueFormatter` read
and show the text. The value type follows the definition (`DefinedValue`),
and the optional `row` is handed to the definition's functions.

```tsx
<DefinedField definition={price} row={order} defaultValue={order.price} />
```

`FieldDefinition`, `FieldPath`, `FieldType` and `FieldFormat` are
re-exported from `@gridkitjs/forms-core`.

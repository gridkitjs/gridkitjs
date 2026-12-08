---
"@gridkitjs/forms-core": minor
---

Adds `FieldDefinition<Row>`, one description of a record's field that a
grid column and a form field both use: `field`, `label`, `type`, `format`,
`valueFormatter`, `valueParser`, `validate`, `options` and `required`; and
`FieldPath<Row>`, the typed path to it. Its functions take
`row: Row | undefined`, since a form may be creating the record.

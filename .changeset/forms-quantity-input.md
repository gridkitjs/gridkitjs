---
"@gridkitjs/forms": minor
---

Adds `QuantityInput`, a quantity with its unit of measure. Its value is
`{ quantity, unit }`, `null` while the quantity is empty. The unit is fixed
with `unit` or chosen with `units` or `unitSource` in a compact picker
inside the same box, as `AmountInput`'s currency is. A unit is an Intl
unit (`"kilogram"`), named by Intl in the locale and `unitDisplay`'s
length, or a `UnitOption` of the app's own (`{ value: "pallet", label:
"pallets" }`), and each can keep its own decimals, so pieces take whole
numbers while kilograms keep three; choosing a unit with fewer rounds the
quantity in the same change. Every event carries `QuantityDetails`, with
`changedPart` `"quantity"` or `"unit"`. The types `Quantity`,
`QuantityDetails`, `QuantityInputProps` and `UnitOption` are exported.

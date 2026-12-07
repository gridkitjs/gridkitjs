---
"@gridkitjs/forms": minor
---

Adds `AmountInput`, an amount of money with its currency. Its value is
`{ amount, currency }`, `null` while the amount is empty. The currency is
fixed with `currency`, its sign drawn where the locale puts it, or chosen
with `currencies` (ISO 4217 codes) or `currencySource` (an
`OptionSource`) in a compact picker inside the same box, which keeps its
choice while the amount is empty. The amount types, pastes and steps as a
`NumberInput`'s, with the currency's minor units as its decimals (two for
EUR, none for JPY, three for KWD) unless `fractionDigits`,
`minimumFractionDigits` or `maximumFractionDigits` say otherwise, and
choosing a currency with fewer rounds the amount in the same change. Tab
moves from the amount to the picker and on, and the input commits once, as
focus leaves it. Every event carries `AmountDetails`: the amount's number
details, its `formatted` text with the currency, and `changedPart`
(`"amount"`, `"currency"`, `"all"` or `null`). A plain form submits
`<name>.amount` and `<name>.currency`. The types `Amount`,
`AmountDetails`, `AmountInputProps`, `MeasuredInputProps` and
`CombinedDetails` are exported.

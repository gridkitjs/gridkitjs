---
"@gridkitjs/forms-core": minor
---

Adds what an amount or a quantity input needs. `readMeasured(number,
code, options)` reads a number and the currency or unit it counts:
`null` while the number is empty, unreadable with `options.missingCode`
when a number has no code, else `{ number, code }` with the number
rounded to `options.fractionDigits(code)`, so 12.34 becomes 12 as the
currency changes from EUR to JPY. `roundNumberValue(value, digits, mode)`
rounds a number value in its own type, and `currencyNames(currency,
locale)` and `unitNames(unit, locale)` read a currency's sign and name and
a unit's short and long names from Intl.

`CompositeFieldOptions` takes `followValue`: the parts whose value
`assemble` may change, which take the field's value at once after another
part's edit, unless they are being typed in, rather than at the commit.

`FormsMessages` gains `amountLabel` ("Amount"), `currencyLabel`
("Currency"), `currencyRequired` ("Choose a currency"), `quantityLabel`
("Quantity"), `unitLabel` ("Unit") and `unitRequired` ("Choose a unit").

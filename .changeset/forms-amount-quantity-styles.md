---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `AmountInput` (`gridkit-forms-amount-input`) and
`QuantityInput` (`gridkit-forms-quantity-input`), which also take the
number input's styles. The currency or unit picker
(`gridkit-forms-amount-input-currency`, `gridkit-forms-quantity-input-unit`)
is part of the box: a compact select at its inline end, divided from the
number by a line, its chevron taking the accent while the list is open, and
the box's focus ring shown while it has focus. A stepper before it closes
up to its divider. One new token tunes it:
`--gridkit-forms-unit-picker-min-width`. In forced colours the divider is
drawn in the text colour.

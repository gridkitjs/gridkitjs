---
"@gridkitjs/forms": minor
---

The prop that turns a date input's popup off is `picker` on every input
that has one: `DateInput` and `DateTimeInput` take `picker` in place of
`calendar`, as `TimeInput` and `PeriodInput` already did. Write
`<DateInput picker={false} />` where it was `<DateInput calendar={false} />`.
The forms packages are not released yet, so `calendar` is gone with no
deprecated alias.

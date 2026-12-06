---
"@gridkitjs/forms": minor
---

First release of `@gridkitjs/forms`, GridKit's form inputs and form
structure for React 19, drawn with `gridkit-forms-*` class names and styled
by the `forms.css` stylesheet in `@gridkitjs/theme-tailwind` or
`@gridkitjs/theme-css`, so a form beside a grid follows the same preset,
dark mode and tokens. It needs no grid package.

- Inputs: `TextInput`, `SearchInput`, `NumberInput`, `PercentInput`,
  `NumberRangeInput`, `MaskedInput`, `DateInput`, `TimeInput`,
  `DateTimeInput`, `PeriodInput` and `DurationInput`, with picker popups on
  the date and time inputs, the `Calendar` and `RangeCalendar`, and the
  toggles `Checkbox` and `Switch`. Each fires the same events in the same
  order, controlled or not, and submits its value under `name` in a plain
  `<form>` too.
- Structure: `Form` (validates on submit and leads the user to the first
  problem), `FormsProvider` (locale, messages, density), `Field` (label,
  description, a `help` toggletip, messages), `FormLayout`, `FormSection`,
  `Fieldset`, `FieldGroup` and `MessageSummary`, with display, read-only
  and disabled modes and three densities.
- `useFieldInput`, the hook every input is built on, for writing an input
  of your own, and `useField` for joining an input of your own to a `Field`.

The types an app writes against are re-exported from `@gridkitjs/forms-core`,
so an app installs and imports `@gridkitjs/forms` alone.

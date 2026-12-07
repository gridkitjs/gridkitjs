# @gridkitjs/forms-lookup

The lookup input of GridKit forms: the user types a record's code, which
resolves to the record on Enter, Tab or leaving the field, with
suggestions as it is typed, read-only description fields showing the
record chosen, and a picker dialog with a grid to find the record by any
column. Built on
[`@gridkitjs/forms`](https://www.npmjs.com/package/@gridkitjs/forms) and,
for its grid parts, [`@gridkitjs/react`](https://www.npmjs.com/package/@gridkitjs/react).

> **Early development.** The API is still moving and may break between minor
> versions.

```bash
pnpm add @gridkitjs/forms-lookup @gridkitjs/forms @gridkitjs/react @gridkitjs/theme-tailwind
```

Import the theme's grid and forms stylesheets, `@gridkitjs/theme-tailwind`
after Tailwind or `@gridkitjs/theme-css` without it:

```css
@import "tailwindcss";
@import "@gridkitjs/theme-tailwind/styles.css";
@import "@gridkitjs/theme-tailwind/forms.css";
```

```tsx
import { Field } from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";

<Field label="Customer">
  <Lookup
    source={customers}
    value={customerId}
    onChange={(event) => setCustomerId(event.value)}
    descriptions={[{ id: "description", label: "Name" }]}
    picker={customerPicker}
  />
</Field>;
```

- **Codes**: an exact code becomes the record; anything else keeps its text
  with a message and blocks a submit.
- **Suggestions** in columns as the code is typed, from `options` or an
  async `source`, or with `dropdown="grid"` as a compact grid.
- **Descriptions** of the chosen record beside the code, or several records
  as chips with `multiple`.
- **Picker**: F4 opens a dialog with search fields and a `DataGrid`, its
  rows in the browser or a page at a time from a server.
- **Filters** from other fields, **recent values**, **create new** and
  **open record**.

The types an app writes against are exported from this package, so an app
imports a lookup from it alone.

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

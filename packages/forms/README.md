# @gridkitjs/forms

React form inputs and form structure for GridKit, styled by the GridKit
themes to match the grid. Built on
[`@gridkitjs/forms-core`](https://www.npmjs.com/package/@gridkitjs/forms-core)
and [`@gridkitjs/forms-dom`](https://www.npmjs.com/package/@gridkitjs/forms-dom).

> **Early development.** The API is still moving and may break between minor
> versions.

```bash
pnpm add @gridkitjs/forms @gridkitjs/theme-tailwind
```

Import the forms stylesheet from either theme, `@gridkitjs/theme-tailwind`
after Tailwind or `@gridkitjs/theme-css` without it. Beside a grid, the
grid's `styles.css` includes it, so import that alone:

```css
@import "tailwindcss";
@import "@gridkitjs/theme-tailwind/forms.css";
```

```tsx
import { Checkbox, Field, Form, TextInput } from "@gridkitjs/forms";

<Form aria-label="Customer" onSubmit={save}>
  <Field label="Name" required>
    <TextInput name="name" />
  </Field>
  <Checkbox name="newsletter" label="Send me the newsletter" />
  <button type="submit">Save</button>
</Form>;
```

The types an app writes against are exported from this package, so an app
imports from it alone.

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

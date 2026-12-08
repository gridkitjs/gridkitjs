# @gridkitjs/forms-tanstack-form

Binds every GridKit forms input to
[TanStack Form](https://tanstack.com/form): the value, the change and blur
handlers, the name, the input's handle and the field's errors as the
input's message. Text an input cannot read, its own rules and a lookup
code still being checked block the submit, and `focusFirstInvalid`
focuses the first field with an error. Built on
[`@gridkitjs/forms`](https://www.npmjs.com/package/@gridkitjs/forms).

> **Early development.** The API is still moving and may break between minor
> versions.

```bash
pnpm add @gridkitjs/forms-tanstack-form @gridkitjs/forms @tanstack/react-form
```

It draws nothing of its own: the inputs are styled by the forms stylesheet
of `@gridkitjs/theme-tailwind` or `@gridkitjs/theme-css`.

```tsx
import { useForm } from "@tanstack/react-form";
import { Form, NumberInput } from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  useFormsField,
} from "@gridkitjs/forms-tanstack-form";

const form = useForm({
  defaultValues: { quantity: null as number | null },
  onSubmit: ({ value }) => save(value),
  onSubmitInvalid: focusFirstInvalid,
});
const quantity = useFormsField({ form, name: "quantity" });

<Form
  noValidate
  onSubmit={(event) => {
    event.preventDefault();
    void form.handleSubmit();
  }}
>
  <NumberInput label="Quantity" required min={1} {...quantity.props} />
</Form>;
```

The input's own rules, `required` and `min` here, block the submit
beside the form's validators. `FormsField` is the same binding as a
component, for an array field's lines.

Warnings, which TanStack Form has not: give a field `warn` rules, and
read them with `useFormWarnings(form)`, whose `store.check()` at submit
lets the app ask "save anyway?". A warning never blocks the submit.

The forms docs' recipes show field arrays, schemas, server errors,
computed and dependent fields and an unsaved-changes guard with TanStack
Form.

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

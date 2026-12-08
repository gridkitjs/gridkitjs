# @gridkitjs/forms-react-hook-form

Binds every GridKit forms input to
[react-hook-form](https://react-hook-form.com): the value, the change and
blur handlers, the name, the ref react-hook-form focuses and the field's
error as the input's message. Text an input cannot read, its own rules
and a lookup code still being checked block the submit. Built on
[`@gridkitjs/forms`](https://www.npmjs.com/package/@gridkitjs/forms).

> **Early development.** The API is still moving and may break between minor
> versions.

```bash
pnpm add @gridkitjs/forms-react-hook-form @gridkitjs/forms react-hook-form
```

It draws nothing of its own: the inputs are styled by the forms stylesheet
of `@gridkitjs/theme-tailwind` or `@gridkitjs/theme-css`.

```tsx
import { useForm } from "react-hook-form";
import { Form, NumberInput } from "@gridkitjs/forms";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";

const { control, handleSubmit } = useForm<{ quantity: number | null }>({
  defaultValues: { quantity: null },
});
const quantity = useFormsController({
  control,
  name: "quantity",
  rules: { required: "Enter a quantity" },
});

<Form noValidate onSubmit={(event) => void handleSubmit(save)(event)}>
  <NumberInput label="Quantity" min={1} {...quantity.props} />
</Form>;
```

With a resolver, wrap it in `withInputErrors(resolver)`, since
react-hook-form runs no field rules when a resolver is set.

Warnings, which react-hook-form has not: give a field `warn` rules, and
read them with `useFormWarnings(control)`, whose `store.check()` at
submit lets the app ask "save anyway?". A warning never blocks the submit.

The forms docs' recipes show field arrays, schemas, server errors,
computed and dependent fields and an unsaved-changes guard with
react-hook-form.

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

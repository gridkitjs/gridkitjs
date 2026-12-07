# @gridkitjs/forms-lookup

The lookup input of GridKit forms: the user types a record's code, which
resolves to the record on Enter, Tab or leaving the field, with
suggestions as it is typed and read-only description fields showing the
record chosen. Built on
[`@gridkitjs/forms`](https://www.npmjs.com/package/@gridkitjs/forms) and,
for its grid parts, [`@gridkitjs/react`](https://www.npmjs.com/package/@gridkitjs/react).

> **Not yet published.** The package is still being built in this
> repository; its first release comes once it is complete.

```tsx
import { Field } from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";

<Field label="Customer">
  <Lookup
    source={customers}
    value={customerId}
    onChange={(event) => setCustomerId(event.value)}
    descriptions={[{ id: "description", label: "Name" }]}
  />
</Field>;
```

It is styled by the forms stylesheet of `@gridkitjs/theme-tailwind` or
`@gridkitjs/theme-css`.

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

# @gridkitjs/forms-dom

The browser behaviours GridKit's form inputs need, as framework-free
TypeScript: the text-input pipeline, segmented dates, stepping, toggles,
auto-grow, popups, Enter navigation and focus helpers. Built on
[`@gridkitjs/forms-core`](https://www.npmjs.com/package/@gridkitjs/forms-core)
and used by [`@gridkitjs/forms`](https://www.npmjs.com/package/@gridkitjs/forms).

> **Early development.** The API is still moving and may break between minor
> versions.

You only need this package to write a forms renderer of your own.
`@gridkitjs/forms` depends on it, so installing that is enough to use the
inputs.

```ts
import { scheduleTimeout } from "@gridkitjs/forms-dom";

const cancel = scheduleTimeout(() => {
  console.log("300ms later");
}, 300);
```

Full documentation: [github.com/gridkitjs/gridkitjs](https://github.com/gridkitjs/gridkitjs#readme)

## License

MIT © Blagoja Blazhevski

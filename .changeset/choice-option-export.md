---
"@gridkitjs/core": minor
"@gridkitjs/react": minor
---

`ChoiceOption`, the type of a column's `options`, is exported from `@gridkitjs/core` and `@gridkitjs/react`, beside `FieldDefinition`, `FieldType`, `FieldFormat` and `FieldPath`, so typing a list of options for a column needs no import from `@gridkitjs/forms-core`. It is the same type under the same name.

```tsx
import type { ChoiceOption } from "@gridkitjs/react";

const priorities: readonly ChoiceOption[] = [
  { value: 1, label: "Low" },
  { value: 2, label: "High" },
];
```

---
"@gridkitjs/forms": minor
---

Add `ChoiceGroup`, a short list of options always in view: native radios
when it holds one key, native checkboxes with `multiple`. `appearance`
draws the options with a mark beside each label (`"plain"`), as cards
with room for a description (`"card"`) or as buttons (`"button"`), and
`orientation` lays them out one under another or in a row that wraps;
only the look changes. In a radio group the arrow keys move and choose,
following the writing direction. Every change commits at once with
`source` and `trigger` `"toggle"`, and it takes every shared input prop.

```tsx
<Field label="Shipping method">
  <ChoiceGroup
    name="shipping"
    appearance="card"
    options={[
      { value: "standard", label: "Standard", description: "3 to 5 days" },
      { value: "express", label: "Express", description: "Next day" },
    ]}
  />
</Field>
```

With `name`, the radios or checkboxes themselves carry it and their
option's key, so a form holds one entry for the chosen radio, or one per
ticked box.

It also exports `GroupBaseProps` and `GroupOptionState`, which
`ListBox` and `ToggleGroup` share.

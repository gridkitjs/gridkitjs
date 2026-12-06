---
"@gridkitjs/forms": minor
---

Add `ToggleGroup`, a row of buttons that press on and off, holding one
key or several with `multiple`. An option can show an `icon`, or only the
icon with `iconOnly`, and `appearance="segmented"` joins the buttons into
one segmented control. Holding one value and `required`, it is a radio
group whose chosen button stays pressed and whose arrows choose;
otherwise its buttons carry `aria-pressed`. Every change commits at once
with `source` and `trigger` `"toggle"`.

```tsx
<Field label="View">
  <ToggleGroup
    required
    appearance="segmented"
    options={[
      { value: "day", label: "Day" },
      { value: "week", label: "Week" },
    ]}
  />
</Field>
```

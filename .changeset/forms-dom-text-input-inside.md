---
"@gridkitjs/forms-dom": minor
---

`TextInputOptions` gains `isInside(node)`: focus moving from the control to
a node it accepts (a dialog the input opened, which hands focus back)
neither commits nor blurs the field, and focus coming back goes on with
the same edit.

---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles `.gridkit-forms-control.is-embedded`, the box of a forms input drawn inside another control, such as a grid cell's editor (a `FormsScope` with `embedded`): it draws no border, background, rounding or focus ring of its own, and drops its minimum height, so it fills the control around it, which draws them.

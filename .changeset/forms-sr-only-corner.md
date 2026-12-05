---
"@gridkitjs/theme-tailwind": patch
"@gridkitjs/theme-css": patch
---

`forms.css` pins the forms' visually hidden text (`gridkit-forms-sr-only`,
such as a message's "Error:" prefix or a hidden label) to the start corner
of its containing block. Before, it stayed at the place it would have had in
the flow. Inside an app's own scroll container with no positioned ancestor,
that place could be thousands of pixels down the page, so the page grew a
second, empty scroll.

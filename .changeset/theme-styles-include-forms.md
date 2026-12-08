---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`styles.css` now includes the forms stylesheet, which draws the grid's inputs; a grid app keeps its one import. An app that also imported `forms.css` can drop that import:

```css
/* Before */
@import "tailwindcss";
@import "@gridkitjs/theme-tailwind/styles.css";
@import "@gridkitjs/theme-tailwind/forms.css";

/* After */
@import "tailwindcss";
@import "@gridkitjs/theme-tailwind/styles.css";
```

Left in, the second import loads the forms rules twice, which draws the same but costs bytes. `@gridkitjs/theme-css/styles.css` imports `./forms.css` from beside it the same way; loaded through a `<link>`, that is one more request, and a bundler inlines it.

A forms popup (a select's list, a date picker, a field's help) sits at the grid's overlay level, z-index 60 where it was 50, so one opened from a grid menu draws above it.

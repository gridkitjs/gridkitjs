---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` styles a lookup's picker dialog: a modal panel
(`gridkit-forms-lookup-dialog`) centred over a backdrop
(`gridkit-forms-lookup-backdrop`) and filling a small screen, with its
title, search fields (`gridkit-forms-lookup-search`), the grid area
(`gridkit-forms-lookup-grid`) taking the height left, the chosen strip
(`gridkit-forms-lookup-chosen`) and the footer with its message and the
Cancel and Choose buttons (`gridkit-forms-lookup-dialog-button`, Choose
filled as a picker's choice). A failed load shows its message and Retry
(`gridkit-forms-lookup-grid-failed`, `gridkit-forms-lookup-grid-retry`).
Three new tokens: `--gridkit-forms-lookup-dialog-width` (default `64rem`)
and `--gridkit-forms-lookup-dialog-height` (default `40rem`) bound the
dialog, and `--gridkit-forms-lookup-backdrop` colours the backdrop. The
dialog follows a pinned colour scheme as a picker popup does, and keeps
its edge in forced colours.

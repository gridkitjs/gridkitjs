---
"@gridkitjs/core": minor
---

A new built-in command, `exportSelection.pdf`, exports the selected rows with
the grid's `pdf` writer. The toolbar's `"export"` dropdown lists it last, while
rows are selected and a writer with `format: "pdf"` is registered. Its label is a
new `GridMessages` key, `exportSelectionPdf` ("Export selection to PDF").

---
"@gridkitjs/export-pdf": minor
---

First release of `@gridkitjs/export-pdf`, a PDF export writer with no
third-party code. Register `pdfWriter()` through `exportWriters`, and "Export to
PDF" downloads what the grid shows; it needs no DOM, so it runs in Node too.

**GridKit ships no font.** For anything beyond Western European Latin (Croatian,
Polish, Cyrillic, Greek and so on) the app must supply a TrueType (`.ttf`) file:

```ts
pdfWriter({
  fonts: {
    regular: "/fonts/NotoSans-Regular.ttf",
    bold: "/fonts/NotoSans-Bold.ttf",
  },
});
```

- Text can be selected and searched. The column names and the page's number are
  on every page, with a title, group headers, summaries and the grand total.
- `page`, `columns`, `styles`, `pageHeader` and `pageFooter` set the paper, the
  widths and the look, and a table too wide for a page gets smaller or is split
  across pages.
- `cellStyle` styles single cells, and `cellContent` puts a link or an image in
  the place of a cell's text.
- A large export leaves the page responsive, reports its progress to
  `onProgress` and stops when it is cancelled.
- Files are tagged for screen readers. None has been checked with one, and they
  make no claim to conform to PDF/UA.
- An export that cannot be written fails with a `PdfExportError` that says what
  to do. Text in a script that runs from right to left or needs shaping, such as
  Arabic, Hebrew, Hindi and Thai, is such a case: print the grid and choose "Save
  as PDF" for it.

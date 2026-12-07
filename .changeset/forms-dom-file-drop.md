---
"@gridkitjs/forms-dom": minor
---

Adds `attachFileDrop`, which takes files dragged over an area: it reports
while files are over it (`onDragChange`), counting entries into children so
the state does not flicker, and hands a drop's files to `onFiles` with the
folders left out; a drag of text or a link is left to the browser.
`attachFilePaste` hands over the files of a paste made inside an element,
and `writeInputFiles(input, files)` makes an `<input type="file">` hold
files through a `DataTransfer`, so a plain form submits dropped and pasted
files too.

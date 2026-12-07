---
"@gridkitjs/forms": minor
---

Adds `FileInput`, which takes files chosen in the file dialog, dropped on it
(or on a larger `dropTarget`) or pasted into it, and lists them with their
name, size and an image's picture. Its value is a list of `FileItem`s: the
files added, plus files uploaded earlier that the app hands back for an edit
form. `accept`, `maxSize`, `minSize` and `maxFiles` turn files down with
their reason, shown and announced at once and passed to `onReject`. It never
uploads: the app reports each file's progress, success or failure (with a
retry) through `status`. A plain form submits the files under `name` and the
kept uploaded files' keys under `existingName`. The types `FileItem`,
`FileStatus`, `FileDetails`, `FileRejection`, `FileRejectEvent` and
`FileInputProps` are exported, and `FileProblem` is re-exported.

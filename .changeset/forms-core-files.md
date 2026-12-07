---
"@gridkitjs/forms-core": minor
---

Adds the checks a file input runs on each file, reading only its `name`,
`size` and `type` (`FileFacts`). `acceptsFile(accept, file)` reads the
native `accept` syntax (`".pdf, image/*"`), `checkFile(file, { accept,
maxSize, minSize })` returns the first limit a file breaks (`"type"`,
`"empty"` or `"size"`) or `null`, `formatFileSize(bytes, locale)` prints a
size in decimal units ("1.2 MB"), `fileHint` builds the hint "PDF or PNG,
up to 5 MB" and `fileRejectionMessage` says why a file was turned down.
`requiredFileRule()` and `maxFilesRule(max)` check a file input's value.

`FormsMessages` gains `chooseFiles(multiple)` ("Choose files"),
`dropFiles` ("Drop to add"), `fileHint(types, maxSize)`, `fileKind(kind)`
("image files"), `fileTooLarge(name, max)`, `fileTooSmall(name, min)`,
`fileEmpty(name)`, `fileType(name)`, `tooManyFiles(max)` ("Up to 3
files"), `requiredFile` ("Choose a file"), `removeFile(name)`,
`fileRemoved(name)`, `filesAdded(count)`, `fileUploading(percent)`
("Uploading 40%") and `fileUploaded` ("Uploaded").

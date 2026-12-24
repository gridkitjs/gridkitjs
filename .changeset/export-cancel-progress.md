---
"@gridkitjs/core": minor
---

An export can be cancelled and followed. `GridExportOptions` takes a
`signal`, an `AbortSignal` or any `ExportAbortSignal`: when it aborts,
`exportFile` rejects with the signal's `reason` at once, whichever writer is
running, and one that has already aborted runs no writer. It also takes an
`onProgress`, which a writer that reports its progress calls with an
`ExportProgress`, `{ done, total }`. A writer finds both in its context's
`options`; writers that read neither keep working as they are.

A `GridCommandHost` may have an `exportSignal`, which gives the export
commands the signal to export under, and `GridMessages` has a new key,
`exportCancelled` ("Export cancelled").

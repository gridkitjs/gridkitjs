---
"@gridkitjs/react": minor
---

An export started from the toolbar, a menu or `runCommand` can be cancelled:
`DataGridApi.cancelExport()` ends it at once and returns whether there was one,
and so does aborting the `signal` in the grid's `export` option. Nothing is
downloaded, a screen reader hears "Export cancelled" rather than "Export
failed", nothing is logged, and the next export can start. `exportData` rejects
with the signal's `reason` when the `signal` in its options aborts.
`ExportAbortSignal` and `ExportProgress` are exported.

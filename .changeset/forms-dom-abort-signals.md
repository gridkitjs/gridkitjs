---
"@gridkitjs/forms-dom": minor
---

Adds `abortSignals`, the browser's `AbortController` as a forms-core
`AbortFactory`: pass it as `abort` to `createOptionSourceController`, and
each request to an option source gets its own `AbortSignal`, aborted when a
newer query supersedes it.

---
"@gridkitjs/react": patch
---

A grid whose `loading` turns on as its sort or page changes, as one under
`dataMode: "server"` does, no longer replaces that change's announcement with
"Loading…" before a screen reader can read it. "Loading…" now follows half a
second later, and is left out when the load has ended by then.

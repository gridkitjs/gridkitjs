---
"@gridkitjs/forms-core": patch
---

`keyChanges`, `addKeys`, `removeKeys`, `scopeState`, `canSelectAll` and
`selectAll` look keys up in a set, so their time grows with the number of
keys rather than with its square. Choosing one option in a list of 10,000
with every one chosen took about half a second; it now takes a few
milliseconds.

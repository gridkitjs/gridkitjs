---
"@gridkitjs/forms-core": minor
---

A field can read its typed text only on a commit, and asynchronously.
`FieldOptions.readOn: "commit"` leaves typing unread (`onInput` fires per
keystroke, `onChange` only on Enter, Tab or blur), and
`FieldOptions.resolveText` reads the text for a commit in place of the
parser, returning a `ParseResult` or a promise of one. While a promise is
pending the field is `checking` and its `TextReading` is the new
`{ kind: "resolving", attempt }`; leaving waits for the answer as for an
asynchronous `onBeforeCommit`, so the events keep their order with `onBlur`
last, and a rejection reads as `messages.checkFailed`. An edit, Escape, a
pick or a clear supersedes the answer. `FieldAction` gains `resolve`.

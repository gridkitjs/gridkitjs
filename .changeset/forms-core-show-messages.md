---
"@gridkitjs/forms-core": minor
---

A field can choose when its messages show. `createFieldController` takes
`showMessages`, a `ShowMessages`: `"touched"` (the default, as before: the
first commit attempt or `reveal()`), `"input"` (the user's first change
too; a `setValue` or `reset` does not count), `"submit"` (`reveal()`
alone) or `"always"` (from the start). `ShowMessages` may gain a member in
a minor release.

`messagesShown(state, showMessages)` says whether a state shows its
messages, `shownMessages(state, showMessages)` takes the same second
argument, and `revealsMessages(showMessages, moment)` is the rule for a
`RevealMoment` (`"input"`, `"commit"`, `"submit"`).

Renderer tier: `fieldReducer` takes `showMessages` as a third argument
(`"touched"` when left out), and its `reveal` action needs a `moment`:
`{ type: "reveal", moment: "submit" }` where it was `{ type: "reveal" }`.

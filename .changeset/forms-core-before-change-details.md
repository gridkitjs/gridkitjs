---
"@gridkitjs/forms-core": minor
---

An `onBeforeChange` event's input details now describe the value proposed,
as its `value` does, rather than the value still held: a range input's
`rule` and `resolved` are the incoming rule and the days it stands for, so
`if (event.rule !== null && event.resolved !== null) event.setValue(event.resolved)`
turns a rule into fixed dates as the date range docs show. `onChange` and
the events after it are unchanged.

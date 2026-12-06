---
"@gridkitjs/forms-core": minor
---

Adds the async option source the choice inputs share. An `OptionSource`
has a `search` that receives the text, the app's dependent `filters`, a
page `cursor` and an abort `signal`, an optional `resolve` for the labels
of keys not loaded, and its tuning (`debounce`, `pageSize`,
`minQueryLength`, `filtering`). Its types are generic over the signal
type, and an `AbortFactory` supplies the signals.

`createOptionSourceController` drives one input's queries: a debounce on
a `Schedule`, a signal per request aborted when a newer query or filter
value supersedes it, answers to older requests ignored even when the
source ignores the signal, paging, retry and local filtering, with every
transition in `sourceReducer`. `createOptionCache` keeps pages by query
and filters and options by key, and batches `resolve` calls across the
inputs that share it.

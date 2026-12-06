---
"@gridkitjs/forms-core": minor
---

The growable unions gain the members the choice inputs report:
`ChangeSource` gains `"remove"` (a chip's or a file's remove button);
`CommitTrigger` gains `"remove"`, `"drop"` and `"paste"`, for inputs that
commit every change; `PopupOpenReason` gains `"typing"` (a search box opened
by typing) and is now documented as growable. A `switch` over any of them
needs a `default` branch.

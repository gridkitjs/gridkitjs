---
"@gridkitjs/forms": minor
---

Closing a date, time, date-time or period picker popup puts focus back on
what opened it. Opened from its button, focus returns to the button, where
it used to go to the segment last focused (or the first segment); opened
with F4 or Alt+ArrowDown, it returns to that segment, as before. This
holds for Escape, a choice that closes the popup, and a press outside on
nothing that takes focus, which used to drop focus to the page and blur
the field; a press on another control still moves focus there.

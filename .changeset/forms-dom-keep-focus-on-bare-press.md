---
"@gridkitjs/forms-dom": minor
---

`attachOverlay` takes `keepFocusOnBarePress`: with it, a press outside the
panel on nothing that takes focus (the page's background, plain text)
leaves focus where the overlay hands it back as it detaches, rather than
letting the browser drop it to the page. A press on a control still moves
focus there. It is off by default, so an overlay without it behaves as
before.

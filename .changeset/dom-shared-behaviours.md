---
"@gridkitjs/dom": patch
---

`attachOverlay`, `placeOverlay`, `attachChecklist`, `createRowVirtualizer`,
`writingDirection` and `createLiveAnnouncer`, with their types, are now
defined in the new `@gridkitjs/forms-dom` package, which `@gridkitjs/dom`
depends on, so the grid and the forms share one copy. `@gridkitjs/dom`
still exports every one of them under the same name, so no import changes,
and `createLiveAnnouncer` still gives its live region the `gridkit-sr-only`
class.

An overlay opened beside an element no longer closes when something
unrelated scrolls, such as a log elsewhere on the page following its newest
line. It still closes on a scroll of the document or of an element that
holds its anchor, which would move the anchor away from it. An overlay
opened at an `{ x, y }` point still closes on any scroll outside it. In
the React grid, a column chooser opened from the toolbar now stays open
while the grid scrolls sideways under it.

The overlay stack lives on `globalThis` under
`Symbol.for("@gridkitjs/overlay-stack")`, so overlays from separately
bundled packages, a form's popup beside a grid's menu, nest in one stack
and Escape closes the topmost of them.

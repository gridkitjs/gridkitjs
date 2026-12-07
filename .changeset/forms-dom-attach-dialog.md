---
"@gridkitjs/forms-dom": minor
---

Adds `attachDialog(panel, { onDismiss, initialFocus, returnFocusTo, returnFocusFallback })`,
which makes a panel a modal dialog: focus moves in, Tab and Shift+Tab cycle
inside it, focus moved out by any other route comes back, a press outside
it moves no focus and dismisses nothing, and focus goes back to what opened
it as it detaches. It sits on the overlay stack `attachOverlay` uses, so a
popup opened inside it stacks above it and takes Escape first;
`onDismiss` hears `"escape"` and `"parent"`. `OverlayInitialFocus` is
unchanged and still exported.

# @gridkitjs/dom

## 0.10.2

### Patch Changes

- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
  - @gridkitjs/core@0.23.0

## 0.10.1

### Patch Changes

- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
  - @gridkitjs/core@0.22.0

## 0.10.0

### Minor Changes

- af55bad: `GridFocusOptions` takes `keepsFocus(element)`: focus on an element inside a cell that it accepts stays there when `focusDrawnCell` draws a move to that cell, as focus on a control already did. `DataGrid` passes it for its cell editors, so an `editTemplate` that focuses a plain element with a `tabindex` (a `<div tabIndex={0}>` stepped through with the arrows) keeps focus when Tab or the ref opens it, where the grid used to take focus back to the cell and commit the edit.
- 3cc43e7: Adds `focusCellEditor(editor, caret, control?)`, which moves focus into an editor drawn inside a grid cell: `control`, or its first focusable element without one, focused without the browser's scroll and with the cell then scrolled into view to the nearest edge. A text field gets its text selected (`"selectAll"`) or the caret after it (`"end"`), with the type `CellEditorCaret`.
- af55bad: `createRowVirtualizer` can keep one row drawn while the window scrolls away from it: `keepRow(index)` keeps it until `keepRow(null)` or `destroy()`. While that row is outside the window, the range `onRange` reports carries it as `kept: { index, spaceBefore, spaceAfter }`, the spacers to draw before and after it in place of the one spacer on its side, so the rows' total height stays the same; `kept` is `null` otherwise. `onRange` now receives a `RowVirtualizerRange`, the `VisibleRange` it received before plus `kept`, and both packages export it with `KeptRow`.

### Patch Changes

- Updated dependencies [af55bad]
- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
  - @gridkitjs/core@0.21.1
  - @gridkitjs/forms-dom@0.2.0

## 0.9.0

### Minor Changes

- ce173b1: `attachChecklist`, re-exported from `@gridkitjs/forms-dom` with its
  `ChecklistOptions` and `AttachedChecklist` types, is deprecated: the grid's
  filter checklist is a forms `ListBox` now, and no part of GridKit calls it.
  It keeps working, and stays exported until the grid's next major.

  **Before:** `attachChecklist(list, { onToggle, scrollToIndex })` from
  `@gridkitjs/dom`.

  **After:** a forms `ListBox` with `multiple` from `@gridkitjs/forms`.

- 21f6c09: Adds `keyOrigin(target)`, which sorts a key event's target as `"text-entry"` (a text-like input, a textarea, a select, editable content, or a textbox, searchbox, combobox, spinbutton or slider role), `"control"` (any other interactive element, such as a button, a link or a checkbox) or `"grid"` (a cell, the grid, anything else), with its type `KeyOrigin`, so a renderer can leave a control's keys to it. `isNativeCopy` now reads a press in any text-entry control as the browser's: a select or a range input joins the text fields it already left alone.

### Patch Changes

- f179192: `attachOverlay`, `placeOverlay`, `attachChecklist`, `createRowVirtualizer`,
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

- 21f6c09: A control a `cellTemplate` or `headerTemplate` draws now keeps its keys. Before, the grid took the arrows, Home, End, Space, Enter, Escape and Ctrl+A pressed in it, so a space typed into an input selected the row, and focusing the control with Tab or a click moved focus to its cell. Now a text field, a textarea or a select keeps every key; a button, a link or a checkbox keeps Space and Enter (activating it without selecting the row) while the arrow keys still move the grid's focus; and Escape in any such control returns focus to its cell without clearing the selection. A grid without controls in its cells behaves as before.
- Updated dependencies [dd9aed0]
- Updated dependencies [6655cb6]
- Updated dependencies [734f5a7]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6655cb6]
- Updated dependencies [6655cb6]
- Updated dependencies [f179192]
- Updated dependencies [d540019]
- Updated dependencies [66c5f18]
- Updated dependencies [86602bd]
- Updated dependencies [d540019]
- Updated dependencies [5098846]
- Updated dependencies [0934df6]
- Updated dependencies [23c5489]
- Updated dependencies [d540019]
- Updated dependencies [ce173b1]
- Updated dependencies [48aa55a]
- Updated dependencies [74c3d98]
- Updated dependencies [f179192]
- Updated dependencies [48aa55a]
- Updated dependencies [23395f6]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [d540019]
- Updated dependencies [d20ccb1]
- Updated dependencies [d20ccb1]
- Updated dependencies [5098846]
- Updated dependencies [ce173b1]
- Updated dependencies [66c5f18]
- Updated dependencies [86602bd]
- Updated dependencies [c949161]
- Updated dependencies [734f5a7]
  - @gridkitjs/core@0.21.0
  - @gridkitjs/forms-dom@0.1.0

## 0.8.1

### Patch Changes

- Updated dependencies [bfca9ed]
- Updated dependencies [c5d32e7]
- Updated dependencies [b292ac6]
- Updated dependencies [bfca9ed]
  - @gridkitjs/core@0.20.0

## 0.8.0

### Minor Changes

- a39e9d6: Gestures, keys and overlays follow the page's writing direction. The new
  `writingDirection(element)` returns `"ltr"` or `"rtl"` from an element's
  computed `direction`, read afresh on every call. Under `dir="rtl"`:

  - `startColumnResizeGesture` grows a column as its left edge is dragged
    leftward, the edge being the column's inline end.
  - `resolveColumnDropTarget` and `resolveGroupByDropTarget` drop before a
    header or chip when the pointer is over its right half.
  - `attachToolbar` moves to the next control on `ArrowLeft`, and
    `attachMenu` opens a submenu on `ArrowLeft` and closes one on
    `ArrowRight`.
  - `placeOverlay` takes an optional `direction` that mirrors the placement:
    `"bottom-start"` lines up with the anchor's right edge and `"right-start"`
    opens to its left. `attachOverlay` defaults it to the panel's own
    direction.
  - `GridFocusController.handleKey` takes an optional `direction` as its
    fourth argument, which the left and right arrows follow.

  Left-to-right pages are unaffected.

- c32ea0d: Breaking: the header, the rows and the footer scroll in one element,
  `.gridkit-data-grid-tables`, both up and down and sideways, with the header
  and footer stuck to its top and bottom. Before, `.gridkit-data-grid-body`
  scrolled the rows up and down under `height`, and
  `.gridkit-data-grid-viewport`, which `DataGridApi.element` returns, scrolled
  the tables sideways. No class, `data-gridkit-*` attribute or ARIA role moves,
  and `element` and `table` are the same elements, but code that reads or sets
  a scroll position, or listens for `scroll`, on the body or the viewport now
  addresses `.gridkit-data-grid-tables`:

  ```ts
  // before
  grid.querySelector(".gridkit-data-grid-body").scrollTop = 0;
  api.element.scrollLeft = 0;

  // after
  const tables = grid.querySelector(".gridkit-data-grid-tables");
  tables.scrollTop = 0;
  tables.scrollLeft = 0;
  ```

  `--gridkit-body-height`, which `height` sets, is set on
  `.gridkit-data-grid-tables` in place of `.gridkit-data-grid-body`; CSS that
  sets it itself sets it there.

  This fixes a grid wider than its container putting its column titles over the
  wrong columns. The rows scrolled sideways on their own, without the header and
  footer, on a horizontal wheel or trackpad over them, a swipe, or keyboard
  focus moving to a column out of view, and scrolling the grid sideways by its
  scrollbar cut the rows off at the container's width. Now the header, rows and
  footer stay in line however the scroll starts, in left-to-right and
  right-to-left pages, with or without `height`. Under `height` the vertical
  scrollbar stays at the grid's visible edge wherever it is scrolled sideways.

  What stays the same: `height` bounds the rows alone, as the scroll area grows
  by the header's and footer's measured heights (a server-rendered grid shows the
  rows that much shorter until it hydrates); the toolbar, group-by bar and pager
  stay where they are; keyboard focus and `scrollToRow` bring a row into view
  clear of the header and footer; and the browser's print of the page is
  unchanged. Under `resizeMode: "fit"` the columns fill the scroll area, so a
  vertical scrollbar no longer makes them overflow sideways by its width.

  `@gridkitjs/dom`: `observeElementHeight` reports an element's height as it
  changes. `measurePageSize(bodyTable, scrollElement?)` takes the element the
  rows scroll in and leaves out their block `scroll-margin`. `createGridFocus`
  scrolls a body cell that focus leaves partly in view the rest of the way
  (`block` and `inline` `"nearest"`). `createRowVirtualizer` works on a scroll
  element whose rows follow a header stuck to its top.

- f502536: Dragging a header shows where it can go when columns are pinned. A column
  only moves within its pin group, and the drop line, the drop, the keyboard
  move and its announcement now agree with that:

  - `ColumnDropContext` takes an optional `pinOf(columnId)`, the edge each
    column is pinned to. With it, `resolveColumnDropTarget` returns `null` over
    a header in another pin group, and only targets that would move the column
    within its own group.
  - While a header is dragged, the headers of the other pin groups carry
    `is-drag-blocked`, which the theme draws with a muted label and a
    `not-allowed` cursor. The gap at the end of a group is marked
    `is-drop-after` on its last header rather than `is-drop-before` on the next
    group's first.
  - Ctrl+Arrow on a header at its group's edge does
    nothing; it announced a move that never happened. A move within a group
    announces the column's position on screen.

### Patch Changes

- e625820: `attachChecklist` gives the list `tabindex="-1"`. In Firefox, which makes an
  element that scrolls focusable, the scrolling list was a tab stop of its own
  before its items, and the arrow keys, Home and End did nothing there; the
  list is now one tab stop, on its item, in every browser. This fixes the
  filter menu's value checklist in `@gridkitjs/react` too.
- f502536: A cell that keyboard focus moves to, or that `scrollToColumn` scrolls to, is
  no longer left partly under a pinned column. The stylesheet gives every
  unpinned header and body cell a `scroll-margin-inline` of the pinned columns'
  widths at each edge, and `createGridFocus` now scrolls a header cell to the
  `nearest` edge after a key moves focus to it, as it already did for body
  cells; Chromium and WebKit left a header cell where focus found it.
- f502536: `attachInfiniteScroll` no longer starts a second load straight after one
  finishes when the new rows have pushed the sentinel out of range. It read
  where the sentinel was from the observer's last report, made before the rows
  arrived, so in a busy browser a load at the bottom of the list could be
  followed by another nobody scrolled for. A finished load now restarts the
  observer, and the next load starts only if the sentinel is still in range.
  This fixes `DataGrid`'s `infiniteScroll` in `@gridkitjs/react` too.
- e625820: A column drag whose own header the renderer moves mid-drag no longer hangs
  Safari. `startDragReorder` and `startColumnResizeGesture` take pointer
  capture back in a task of their own after the browser releases it, rather
  than from inside `lostpointercapture`, which WebKit answered by hanging the
  page on the next pointer move. A pending recapture is dropped when the
  gesture ends, is cancelled or its `signal` aborts.
- Updated dependencies [42c8dc2]
- Updated dependencies [e4bb289]
- Updated dependencies [42c8dc2]
- Updated dependencies [42c8dc2]
- Updated dependencies [a39e9d6]
- Updated dependencies [abcf889]
- Updated dependencies [abcf889]
  - @gridkitjs/core@0.19.0

## 0.7.0

### Minor Changes

- f7250e8: Breaking: every class name the grid renders starts with `gridkit-`, so the theme's rules can no longer match a host page's own elements and a host's rules no longer reach into the grid. The rest of each name is unchanged (`grid-row` is `gridkit-grid-row`, `header-cell` is `gridkit-header-cell`, `borders-all` is `gridkit-borders-all`), and the `is-*` state classes keep their names. Names that already started with `gridkit-` are unchanged too. Custom CSS and test selectors that name a grid class add the prefix:

  ```css
  /* Before */
  .grid-row.is-overdue {
    color: red;
  }

  /* After */
  .gridkit-grid-row.is-overdue {
    color: red;
  }
  ```

  ```ts
  // Before
  page.locator(".header-cell.is-selected");

  // After
  page.locator(".gridkit-header-cell.is-selected");
  ```

  The print document and the HTML table `@gridkitjs/core` writes for copy and print follow the same rule: `export-group`, `export-group-summary`, `print-title`, `print-subtitle` and `print-timestamp` are `gridkit-export-group`, `gridkit-export-group-summary`, `gridkit-print-title`, `gridkit-print-subtitle` and `gridkit-print-timestamp`, and `printStyles` from `@gridkitjs/dom` targets them.

### Patch Changes

- f4b7ff4: The packages declare `"sideEffects": false`, so a bundler drops the modules an app imports nothing from. None of them does work at import.
- Updated dependencies [5450e0c]
- Updated dependencies [f4b7ff4]
- Updated dependencies [6302ace]
- Updated dependencies [e4196d1]
- Updated dependencies [f7250e8]
- Updated dependencies [f4b7ff4]
- Updated dependencies [5450e0c]
- Updated dependencies [9499370]
- Updated dependencies [f4b7ff4]
  - @gridkitjs/core@0.18.0

## 0.6.0

### Minor Changes

- e09082a: `RowVirtualizer` has a `measureRows(rows)` method, which reads the heights of
  rows already on screen (`[index, element]` pairs) and works out the window
  once. Call it after `setRowCount` on a virtualizer created over rows drawn
  before it existed, so its first window matches them rather than one placed by
  `estimatedRowHeight`.

### Patch Changes

- dec6ab8: A gesture started by `startDragReorder` or `startColumnResizeGesture` keeps
  following the pointer when its element is moved elsewhere in the document
  mid-gesture, as a keyed list moves a header when a controlled `columnOrder`
  changes during the drag. The browser released the pointer capture on the
  move, so the gesture stopped hearing moves and the release: its ghost and
  drop marker stayed drawn until the next press or Escape.

## 0.5.0

### Minor Changes

- d631aba: Breaking: `DragReorderState`, what `startDragReorder` reports through
  `onState`, is a union tagged `kind`. While nothing is dragged it is
  `{ kind: "idle" }` (`NO_DRAG`, reported on release and cancel alike); once a
  press has become a drag it is `{ kind: "dragging", draggedId, dropTarget,
ghostTransform }`, with `draggedId` and `ghostTransform` no longer nullable.
  A reader that tested for `null` checks `kind` instead, and reads the fields
  only while dragging:

  ```ts
  // Before
  onState: (state) => {
    if (state.draggedId === null) clearDrag();
    else drawDrag(state.draggedId, state.ghostTransform);
  };

  // After
  onState: (state) => {
    if (state.kind === "idle") clearDrag();
    else drawDrag(state.draggedId, state.ghostTransform);
  };
  ```

- 77b851d: Breaking: `createGridFocus`'s `focusCell` takes the cell as one `GridFocus`
  from `@gridkitjs/core` instead of a row and a column, and `getFocus()`
  returns that shape, which names the header as an area instead of row `-1`.

  ```ts
  import { bodyFocus, headerFocus } from "@gridkitjs/core";

  // Before
  focus.focusCell(rowIndex, columnIndex);
  focus.focusCell(HEADER_ROW, columnIndex);
  const onHeader = focus.getFocus().rowIndex === HEADER_ROW;

  // After
  focus.focusCell(bodyFocus(rowIndex, columnIndex));
  focus.focusCell(headerFocus(columnIndex));
  const onHeader = focus.getFocus().area === "header";
  ```

### Patch Changes

- 0467527: An `attachChecklist` checklist does nothing once `detach()` has run. Its
  `focusItem` used to still scroll the list and report the move through
  `onFocusChange`, and a later `setCount` could focus the item that move had
  asked for.
- 0467527: `attachInfiniteScroll` loads again when a load that never reported
  `isLoadingMore: true` adds rows that leave the sentinel in range. Such a load,
  one that finishes within a single render, used to stop loading until the
  sentinel was scrolled out of range and back. While a request is outstanding,
  an `update` now notices rows moving the sentinel and loads again if it is
  still in range; an update that moves nothing still doesn't repeat the request.
- 0467527: `printDocument` waits at most 3 seconds for the print frame's fonts before
  opening the print dialog. A font that never finished loading used to keep
  the print from ever opening or settling, and every later print was refused
  as if that one were still open.
- 0467527: `startColumnResizeGesture` reports the end of a drag that brings the column
  back to its start width: `onEnd` receives that width, where it used to
  receive `null`, so a grid's `onColumnResize` saw the drag's `"move"` events
  and never its `"end"`. A click on the handle, which never changes the width,
  still reports `null`.
- 0467527: `createRowVirtualizer`'s `resetHeights` drops a `scrollToIndex` still waiting
  for its row to mount. A scroll asked for just before a sort or filter used to
  scroll to whichever row took that index once it mounted.
- Updated dependencies [f0a8a8a]
- Updated dependencies [53d54fd]
- Updated dependencies [0784333]
- Updated dependencies [a2bfcd7]
- Updated dependencies [77b851d]
- Updated dependencies [9c1c06b]
  - @gridkitjs/core@0.17.0

## 0.4.0

### Minor Changes

- c5ff365: `DragReorderHandlers` and `ColumnResizeGestureHandlers` take an optional
  `signal`, an `AbortSignal`. Aborting it cancels the gesture as Escape does
  (`onState(NO_DRAG)` for a drag, `onCancel()` for a resize) and releases its
  listeners and pointer capture, so a renderer can end a gesture whose element
  goes away mid-drag. With a signal that is already aborted,
  `startDragReorder` and `startColumnResizeGesture` start nothing and return
  `false`.
- 7007a80: `createGridFocus`'s `attach` takes an optional second argument, `root`: the
  grid element holding the rows. Given one, a move still waiting for its
  virtualized row to mount is dropped when focus leaves `root` or the user
  scrolls or presses inside it, so the row mounting later no longer scrolls
  the grid back to it or pulls focus back into the grid.

  ```ts
  focus.attach({ getHeaderRow, getBodyRow }, gridElement);
  ```

- 35d135c: `attachOverlay` takes a `returnFocusFallback` option: a function naming where
  focus goes on detach when `returnFocusTo` is `null` or has left the page, as a
  menu button does when an item in its menu hides it. Without it, focus falls to
  the page as before.

### Patch Changes

- c5ff365: `startDragReorder` opens a drag once the pointer has travelled 4 pixels in any
  direction, as documented. It used to count horizontal travel only, so a header
  dragged straight up toward the group-by bar never opened a drag.
- c5ff365: `startDragReorder` and `startColumnResizeGesture` follow only the pointer that
  started them. A second finger landing mid-gesture used to steer the drag or
  resize, and lifting it ended the gesture; its events are now ignored.
- 7007a80: `attachInfiniteScroll` no longer stops loading for good after a load that
  never reported `isLoadingMore: true`, such as one that finished within a
  single render or an `onLoadMore` that started nothing. A load is now
  re-armed when it finishes, when `hasMore` changes (a new dataset loads
  again while the sentinel is in range), or when the sentinel leaves
  `rootMargin` and comes back. An `update` after `detach()` does nothing,
  where it used to start observing again.
- 7007a80: `attachMenu` starts the typeahead afresh after any other key it acts on, so
  a letter typed after an arrow key searches for that letter alone rather than
  for every letter typed in the last half second. A key it acts on also
  cancels the wait of a pointer resting on an item, so a submenu item the
  pointer was resting on no longer opens its submenu after the keyboard moved
  focus on.
- 7007a80: A scroll or focus move still waiting for its row or item to mount no longer
  acts once it no longer applies. `createRowVirtualizer`'s `scrollToIndex`
  replaces a far scroll still waiting when it is called again, even for a
  mounted row, and drops it when `setRowCount` no longer holds its row; the
  far row mounting later used to scroll the list back to it. After
  `destroy()`, `scrollToIndex` no longer scrolls. `attachChecklist`'s
  `setCount` moves a focus move waiting for an item past the new end to the
  last item, as it does the focused place, where the item first asked for
  used to take focus whenever it mounted later.
- 7007a80: `printDocument` cleans up after a print that fails. When the browser fails
  to open the print dialog, the listeners the print added to `window` are
  removed along with its frame. When the frame is taken out of the page
  before it loads, the promise rejects instead of never settling, so later
  prints are no longer refused as if that one were still open.
- Updated dependencies [071c1b7]
- Updated dependencies [04748e4]
- Updated dependencies [0e66a82]
- Updated dependencies [04748e4]
- Updated dependencies [071c1b7]
- Updated dependencies [071c1b7]
  - @gridkitjs/core@0.16.0

## 0.3.3

### Patch Changes

- Updated dependencies [8ac72f8]
- Updated dependencies [9d549d2]
- Updated dependencies [2de78a3]
- Updated dependencies [479e045]
  - @gridkitjs/core@0.15.0

## 0.3.2

### Patch Changes

- Updated dependencies [2980dcf]
  - @gridkitjs/core@0.14.1

## 0.3.1

### Patch Changes

- Updated dependencies [2ac1c45]
- Updated dependencies [6a4c6c2]
- Updated dependencies [6a4c6c2]
  - @gridkitjs/core@0.14.0

## 0.3.0

### Minor Changes

- ae1edc7: `attachChecklist(list, { onToggle, onFocusChange, scrollToIndex })` gives a
  long, virtualized multi-select list one tab stop: the arrow keys, Home, End,
  PageUp and PageDown move focus among its items, focusing one outside the
  mounted window once it mounts, and Space or a click reports `onToggle(index)`.
  Enter is left to the form around it. It returns `setCount(count)`,
  `focusItem(index)` and `detach()`, and sets only `tabindex`; the renderer
  draws the `listbox`/`option` roles and `aria-checked`.
- 812d0b6: `downloadBlob(blob, fileName)` saves a `Blob` as a file through the browser's
  own download, with nothing opened or navigated to — where a renderer's export
  ends once it has made a `Blob` of the file `exportFile` wrote.
- 0119cd3: `printDocument({ title, bodyHtml, styles })` prints a document through a
  hidden, zero-size frame — its own page, so a print holds exactly what was
  built, every row rather than what a virtualised grid has drawn — and resolves
  once the print dialog has closed and the frame is removed. One print runs at a
  time; a call while one is open resolves without printing. `printStyles(page)`
  is the structural stylesheet the frame needs for a `PrintPage` from
  `@gridkitjs/core`'s `buildPrintDocument`: paper size and orientation, a header
  row repeated on every page, rows kept whole, neutral borders, indented group
  headers, and page numbers where the browser draws `@page` margin boxes. Add
  rules after it, or pass a stylesheet of your own as `styles`.
- ebac1dd: `writeClipboard({ text, html })` puts a copy on the clipboard as both
  `text/plain` and `text/html`, through the async Clipboard API with a
  `ClipboardItem`, else its `writeText`, else the legacy `copy` event for a page
  outside a secure context. It returns a promise that rejects only when every
  way fails. `isNativeCopy(target)` says whether a copy key pressed there belongs
  to the browser — in a text field, or with text highlighted on the page — so a
  renderer copying on Ctrl+C can leave it alone.
- ae1edc7: `attachOverlay` takes a `trapFocus` option for a dialog-like panel: Tab from
  its last tabbable element moves to its first, and Shift+Tab from its first to
  its last, instead of leaving the panel and dismissing it with `"blur"`. A
  pointer down outside, or focus moved out by a script, still dismisses it.

### Patch Changes

- bd78d43: The package manifests and READMEs now point at the repository's current home, `github.com/gridkitjs/gridkitjs`.
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [812d0b6]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [0119cd3]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [1026158]
- Updated dependencies [1026158]
- Updated dependencies [a5ace0c]
- Updated dependencies [098fd6e]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [bd78d43]
  - @gridkitjs/core@0.13.0

## 0.2.1

### Patch Changes

- Updated dependencies [0cf56d4]
- Updated dependencies [0cf56d4]
  - @gridkitjs/core@0.12.1

## 0.2.0

### Minor Changes

- 183babc: `attachContextMenuTrigger` also asks for a menu on a touch long-press: a
  primary touch resting for half a second without moving, reported as a
  `"pointer"` request at the touch's point. A browser's own `contextmenu` for
  the same press asks only once, and once the long-press opened a menu, the
  click its lifting brings is taken so it does not land in the menu or the cell
  under it.
- 183babc: `attachContextMenuTrigger(root, { onRequest })` reports each context menu the
  user asks for inside `root` — a right-click, Shift+F10 or the ContextMenu
  key — with the element it was asked on, the pointer's position (`null` from
  the keyboard) and how it was asked. `onRequest` answers whether it opened a
  menu, which prevents the browser's own. A key press asks once, even where the
  browser follows it with a `contextmenu` event of its own, and an event a cell
  template already prevented is left to the template.
- 3758583: `attachMenu(panel, options)` makes a `role="menu"` panel a renderer drew
  behave as a menu, following the WAI-ARIA menu pattern. Items are found by
  their menu item role and `data-gridkit-menu-item` id, with one of them the tab
  stop. The arrow keys, Home, End and typeahead move focus among them; Enter,
  Space and a click choose one (`onActivate`), never a disabled one; ArrowRight,
  or the pointer resting on a submenu item, asks for its submenu
  (`onOpenSubmenu`), and ArrowLeft in a submenu asks to close it
  (`onCloseSubmenu`); resting on another item asks to close the open submenu
  (`onCollapseSubmenu`); Tab asks to close every menu (`onClose`). It returns
  `focusItem` and `detach`. Escape stays with `attachOverlay`'s stack, so a
  submenu shown in an overlay of its own above its menu closes alone.
- 4193f42: `attachOverlay` takes two new options and keeps a panel attached as it
  changes size:

  - `initialFocus` — `"first"` (the default, as before), `"panel"`, `"none"` or
    an element — says where focus goes when the overlay attaches.
  - `offset`, also taken by `placeOverlay`, shifts the panel along the anchor's
    edge, so a submenu opened `right-start` can line its first item up with the
    item that opened it.
  - The panel is placed again whenever its own size changes, so a panel flipped
    above its anchor keeps its bottom edge against it as its content shrinks.

- 66c2815: `attachOverlay` takes `ignoreScrollAfterInput`: when `true`, a scroll outside
  the panel in the two animation frames after an `input` or `change` event inside
  it does not dismiss it, so a panel whose controls change the page under it is
  not closed by what they cause. Every other scroll outside the panel still
  dismisses it, and without the option nothing changes.
- 4193f42: Overlays attached with `attachOverlay` now stack in the order they attach, so
  a submenu or a picker can open above the overlay it came from.

  - Escape asks only the topmost overlay to close, and is now consumed: it is
    taken in the capture phase on `window` with `preventDefault()` and
    `stopPropagation()`, so no other listener on the page hears an Escape that
    closed an overlay. With no overlay open, Escape is left alone.
  - A pointer down or a focus move inside an overlay above counts as inside
    every overlay below it.
  - Detaching an overlay dismisses the overlays above it with a new
    `OverlayDismissReason`, `"parent"`, and detaches them. A `switch` over the
    reason that must be exhaustive needs a case for it.

- 5f9a5da: `attachToolbar(toolbar)` makes a `role="toolbar"` element a renderer drew one
  tab stop, following the WAI-ARIA toolbar pattern. Its entries are found by
  `data-gridkit-toolbar-item`, each entry's control being the entry itself or
  the first focusable element in it; ArrowRight and ArrowLeft move between them,
  wrapping, and Home and End go to the ends, passing over separators and
  spacers and keeping `aria-disabled` controls focusable. The tab stop follows
  focus and survives entries coming and going. A text field keeps Home, End and
  the arrows while its caret has text to move through, and the arrows lead out
  of it at either end.
- 66c2815: `ToolbarOverflowItem` takes an optional `label`. When `update` finds an entry's
  label changed while it was in "More", `observeToolbarOverflow` forgets the
  width it remembered for it and measures it afresh, so an entry whose label grew
  shorter comes back out of "More" once it fits. `resolveToolbar`'s items carry
  their labels already.
- 5f9a5da: `observeToolbarOverflow(toolbar, { items, onChange })` measures a toolbar's
  entries and the room it has, and reports how many entries fit — core's
  `fitToolbarItems` count — straight away and whenever that changes: as the
  toolbar or an entry resizes, or as entries are drawn or taken away. Entries
  are found by `data-gridkit-toolbar-item` and the "More" button by
  `data-gridkit-toolbar-more`; an entry moved into "More" keeps the width it
  was last measured at, a spacer counts as nothing, and the toolbar's padding
  and gap are allowed for. It returns `update(options)`, for new items, and
  `detach()`.

### Patch Changes

- 22cf630: An overlay whose anchor element leaves the page while it is open — the header
  of a column a panel just hid — is now placed again beside where the anchor
  last was when its size changes, rather than in the viewport's top-left corner.
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [22cf630]
- Updated dependencies [66c2815]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [1fdf433]
- Updated dependencies [1fdf433]
- Updated dependencies [3758583]
- Updated dependencies [3758583]
- Updated dependencies [db2ba38]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
  - @gridkitjs/core@0.12.0

## 0.1.0

### Minor Changes

- da4fbda: `bodyCellFrom`, `groupRowFrom` and `bodyRowFrom` turn a delegated body event's
  target into the data cell, group-header row or body row it addresses, by the
  grid's `data-gridkit-*` attributes.
- da4fbda: `startColumnResizeGesture(handle, press, session, { onMove, onEnd, onCancel })`
  drags a column's edge with the pointer captured, reporting each width,
  `onEnd(null)` for a click that resized nothing, and `onCancel` on Escape. Only
  the main button of the primary pointer starts it. `measureColumnContent(table,
columnId)` measures the width a column's widest rendered cell needs.
- da4fbda: `startDragReorder(id, grabElement, press, { resolveTarget, onState, onDrop })`
  runs a reorder drag: a 4-pixel threshold before it opens, the ghost's
  `transform`, and the drop target on every move, reported through `onState` and
  reset to `NO_DRAG` when it ends. Only the main button of the primary pointer
  starts one. `resolveColumnDropTarget` and `resolveGroupByDropTarget` hit-test
  the grid's headers and group-by bar.
- da4fbda: `observeElementWidth(element, onWidth)` reports an element's `clientWidth` at
  once and on every change, and returns the function that disconnects it.
- da4fbda: `createGridFocus({ rowCount, columnCount, isSkippableRow, virtualRange })`
  keeps a grid's single tab stop: `getFocus`, `subscribe`, `focusCell`,
  `handleKey(key, modifiers, pageSize)` for the navigation keys, `attach` to the
  rendered rows, and `focusDrawnCell` to move the browser's focus once a move is
  drawn — scrolling a virtualized row into range first. `findBodyRow` and
  `measurePageSize` read the grid's markup.
- da4fbda: `attachInfiniteScroll(root, { sentinel, hasMore, onLoadMore, isLoadingMore,
rootMargin })` calls `onLoadMore` as the sentinel nears the bottom of `root`,
  once per approach until a load in flight finishes, and returns `update` and
  `detach`.
- da4fbda: `createLiveAnnouncer(container?)` adds a visually hidden, polite live region
  (`role="status"`, class `gridkit-sr-only`) and returns `announce(text)` and
  `destroy()`. Announcing the same text twice in a row reads it out twice.
- da4fbda: `attachOverlay(anchor, panel, { placement, gap, onDismiss, returnFocusTo })`
  positions a panel beside an element or a point — flipping to the other side or
  edge when it would run off screen — moves focus into it, and reports
  `onDismiss` on Escape, a pointer down outside it, a scroll, a resize or focus
  leaving it. Detaching returns focus. `placeOverlay` is the placement
  arithmetic on its own.
- da4fbda: New package: `@gridkitjs/dom`, the browser behaviours a GridKit renderer
  attaches to its own markup — pointer gestures, focus movement, observers, row
  virtualization, overlays and a live-region announcer — as framework-free
  TypeScript. You only need it to write a renderer; `@gridkitjs/react` depends
  on it already.
- da4fbda: `createRowVirtualizer(scrollElement, { estimatedRowHeight, overscan, onRange })`
  windows rows of any height down to those near the scroll position, measuring
  each mounted row, and reports the window through `onRange` only when it moves.
  It has `setRowCount`, `resetHeights`, `measureRow(index)` ref callbacks,
  `scrollToIndex` (which corrects itself once an unmounted target mounts) and
  `destroy`.

### Patch Changes

- Updated dependencies [78e10e5]
- Updated dependencies [6af35c6]
- Updated dependencies [6af35c6]
- Updated dependencies [bad8ea3]
- Updated dependencies [bad8ea3]
- Updated dependencies [78e10e5]
- Updated dependencies [44759b4]
- Updated dependencies [bad8ea3]
- Updated dependencies [8d411eb]
- Updated dependencies [bad8ea3]
- Updated dependencies [78e10e5]
- Updated dependencies [44759b4]
- Updated dependencies [bad8ea3]
- Updated dependencies [8d411eb]
  - @gridkitjs/core@0.11.0

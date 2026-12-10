# @gridkitjs/theme-css

## 0.6.0

### Minor Changes

- 3cc43e7: Styles the cell editor: `.gridkit-cell-editor` fills the cell being edited (`.gridkit-grid-cell.is-editing`) over its padding box, opaque and with the grid's focus ring, in pinned columns too; the built-in editor's forms input, `.gridkit-cell-editor-input`, fills it with no border or ring of its own and keeps the cell's inline padding, so the cell keeps its size, a boolean's checkbox sitting at the cell's start; `.is-invalid` rings it in the error colour, and `.gridkit-cell-editor-error` hangs under it, over the rows below, without moving them, in the grid's text colour with an error-coloured border. `.gridkit-data-grid-body` is now its own stacking context (`isolation: isolate`), which keeps what the rows lift over each other under the header and footer; nothing painted differs for a grid without an editor.
- 3cc43e7: `forms.css` styles `.gridkit-forms-control.is-embedded`, the box of a forms input drawn inside another control, such as a grid cell's editor (a `FormsScope` with `embedded`): it draws no border, background, rounding or focus ring of its own, and drops its minimum height, so it fills the control around it, which draws them.

## 0.5.0

### Minor Changes

- fa7e061: `forms.css` styles `AmountInput` (`gridkit-forms-amount-input`) and
  `QuantityInput` (`gridkit-forms-quantity-input`), which also take the
  number input's styles. The currency or unit picker
  (`gridkit-forms-amount-input-currency`, `gridkit-forms-quantity-input-unit`)
  is part of the box: a compact select at its inline end, divided from the
  number by a line, its chevron taking the accent while the list is open, and
  the box's focus ring shown while it has focus. A stepper before it closes
  up to its divider. One new token tunes it:
  `--gridkit-forms-unit-picker-min-width`. In forced colours the divider is
  drawn in the text colour.
- 23c5489: `forms.css` styles `Autocomplete` (`gridkit-forms-autocomplete`, its
  `-control` and `-popup`) and `TagInput` (`gridkit-forms-tag-input`, its
  `-control` and `-popup`) as it styles a `Select`: the box with its focus
  ring, the chevron taking the accent while the list is open, the tags as
  chips before the text box, and the popup's density. A tag that fails its
  check (`gridkit-forms-chip` with `is-invalid`) has a dashed border in the
  error colour, drawn thicker in forced colours.
- 00265f4: `forms.css` styles the forms packages' calendars (`gridkit-forms-calendar`,
  `gridkit-forms-range-calendar`): each month's header with its previous and
  next buttons around the title, and a grid of six weeks whose cells are
  squares of `--gridkit-forms-calendar-cell-size` (2.25rem by default), at
  least the minimum target size on a touch screen. The chosen day and a
  range's ends take the strong selected colour in bold, the days between them
  `--gridkit-forms-calendar-range-bg` (the selected colour by default), and a
  range still being picked shows lighter. Today is ringed in the accent;
  other months' days and days that cannot be chosen are muted. The month view
  lays a year's months out three to a row above a scrolling list of years. A
  range calendar sets its months side by side. The arrows of the month
  buttons follow `dir`, and under forced colours chosen days draw in
  `Highlight`, today is outlined and unavailable days are `GrayText`.
- 90aa03c: `forms.css` styles the forms packages' segmented date, time and date-time
  inputs (`gridkit-forms-date-input`, `gridkit-forms-time-input`,
  `gridkit-forms-date-time-input`) in the box every text input shares. The
  segments (`gridkit-forms-segment`, with a state per segment such as
  `is-month` or `is-day-period`) sit in a row (`gridkit-forms-segments`), each
  as wide as its text, in tabular figures, with the literals between them
  (`gridkit-forms-segment-literal`) kept as written; runs of segments that
  read left to right (`gridkit-forms-segment-run`) keep their order in a
  right-to-left field. The focused segment takes the accent, or
  `--gridkit-forms-segment-active-bg` and `--gridkit-forms-segment-active-fg`
  when set, and an empty one shows its placeholder in the muted colour, or
  `--gridkit-forms-segment-placeholder-color`. The box for shortcuts
  (`gridkit-forms-date-text`) takes the segments' place while it shows. A
  resting floating label hides the literals until it rises; under forced
  colours the focused segment draws in `Highlight`, and on a touch screen
  each segment is at least the minimum target's height.
- 7bb8748: `forms.css` styles the forms packages' picker popups. The button that opens
  one (`gridkit-forms-picker-button`, with `gridkit-forms-calendar-button` on a
  date input) sits in the box after the segments like the clear button: a
  muted icon, the body colour on hover, its own focus ring, the accent while
  its popup is open (`is-open`), and at least the minimum target size on a
  touch screen. The popup (`gridkit-forms-picker-popup`, with
  `gridkit-forms-calendar-popup` around a date input's calendar) is a panel on
  the surface colour with a line round it, the grid's overlay shadow and a
  `z-index` of 50, and keeps its border under forced colours. Drawn in the
  document's body, away from a `gridkit-light` or `gridkit-dark` wrapper, it is
  pinned to its field's palette by `is-light` or `is-dark`. `forms.css` now
  declares `--gridkit-overlay-shadow` and `--gridkit-overlay-shadow-color` with
  the defaults `styles.css` gives them, so the shadow works without the grid's
  stylesheet.
- 0429fe8: `forms.css` styles the forms packages' date and date-time range inputs
  (`gridkit-forms-date-range-input`, `gridkit-forms-date-time-range-input`)
  on the number range's box, separator and span: each end
  (`gridkit-forms-range-start`, `gridkit-forms-range-end`) holds its
  segments in a row as wide as them, shrinking with them in a narrow box.
  The date range popup (`gridkit-forms-date-range-popup`) lays out what the
  input draws before its range calendar beside it, above it where the page
  is too narrow, and is never wider than the page. Both roots take the forms
  reset and font size every other forms root does.
- f179192: `forms.css` styles a field's help. `gridkit-forms-field-label-row` sets the
  label and its help button on one line, and holds the button alone at the
  inline end above a floating label. The button
  (`gridkit-forms-field-help-button`) is a question mark in the muted colour,
  the body colour on hover and the accent while its panel shows (`is-open`),
  with its own focus ring, and at least the forms' minimum target size on a
  touch screen. The panel (`gridkit-forms-field-help`) is drawn in the
  document's body as a picker popup is, on the surface with a line round it
  and the overlay shadow, its text in the hint size and at most 20rem wide,
  pinned to its field's colour scheme by `is-light` or `is-dark`; under forced
  colours it keeps its edge.
- eccea69: `forms.css` styles the forms packages' fields: a label above, beside
  (`--gridkit-forms-label-width`, 10rem by default), visually hidden or
  floating inside the control until it rises onto its top border, the
  required and optional markers, the description, and messages whose icon
  takes the colour of their severity while their text keeps the body colour.
  A floating label rests without a transition under
  `prefers-reduced-motion`. The rules live in `@layer base`, scoped to
  `.gridkit-forms-*` classes.
- 74c3d98: `forms.css` styles `FileInput` (`gridkit-forms-file-input`): a drop zone with
  a dashed border, filled while files are dragged over it and taking the
  colour of the field's most serious message, above the list of files, each a
  row with its picture or icon, its name over its size and upload status, a
  progress bar (a sliding one while the progress is not known) and its "Try
  again" and remove buttons. Four new tokens tune it:
  `--gridkit-forms-drop-zone-border`, `--gridkit-forms-drop-zone-active-bg`,
  `--gridkit-forms-file-preview-size` and `--gridkit-forms-progress-height`.
  In forced colours the zone keeps a dashed border and the bar is drawn in the
  system's highlight; with reduced motion an unknown progress is a still,
  striped bar; under a coarse pointer the buttons are at least the minimum
  target size.
- 1ca833f: `forms.css` has a second look for a floating label: under the class
  `gridkit-forms-floating-above`, on a field or on any element around it
  (`<html>`, a form, a section), a raised label sits above the control, where
  a top label sits, in line with its inline start and at the same size as a
  label raised onto the border, instead of on its top border. The field keeps
  the room above the control at all times, so rising moves nothing else; at
  rest the label lies inside the control as before. Without the class a
  raised label still sits on the border.
- eccea69: A floating label in `forms.css` now glides between resting and raised
  instead of jumping. It moves and shrinks by a transition of its
  `transform` (ease-out, 0.18s by default, set with
  `--gridkit-forms-label-transition-duration`), with its colour and
  background fading alongside, rather than by changing its `font-size`,
  offsets and padding; it scales from its inline start, so it mirrors under
  `dir="rtl"`. The label keeps its weight in both places, and a placeholder
  fades in as it rises. Under `prefers-reduced-motion: reduce` it still
  moves without a transition.
- 5098846: `forms.css` styles `ChoiceGroup` (`gridkit-forms-choice-group` and its
  options, plain, as cards or as buttons), `ListBox`
  (`gridkit-forms-list-box`, its search box and its list, drawn as a text
  box is) and `ToggleGroup` (`gridkit-forms-toggle-group` and its buttons,
  or one segmented track that wraps when zoomed in), in every density,
  severity and state, in forced colours and under a coarse pointer. A
  pressed toggle's border is doubled by a ring inside it, so its state
  shows beyond colour and it keeps its width. A pressed button's
  description takes its label's colour, which keeps its contrast on the
  pressed fill.

  New tokens: `--gridkit-forms-list-box-height`,
  `--gridkit-forms-card-padding`, and the colours
  `--gridkit-forms-card-selected-bg`, `--gridkit-forms-card-selected-border`,
  `--gridkit-forms-toggle-pressed-bg`, `--gridkit-forms-toggle-pressed-border`
  and `--gridkit-forms-segmented-bg`.

- 66c5f18: `forms.css` styles a lookup's description fields drawn as fields
  (`gridkit-forms-lookup.is-description-field`): each description is a
  read-only box like the code's, with its muted background, border and
  radius, as tall as the code box in every density and cut with an ellipsis.
  Its label sits above the box, or on the box's top border under a floating
  label (above it under `gridkit-forms-floating-above`), so the boxes line up
  with the code box. The box keeps its edge in forced colours.
- 0934df6: `forms.css` styles a lookup's dropdown grid (`gridkit-forms-lookup-dropdown`,
  its grid in `gridkit-forms-lookup-dropdown-content`): a picker popup as
  tall as `--gridkit-forms-lookup-dropdown-height` (default `20rem`) and at
  least `--gridkit-forms-lookup-dropdown-min-width` wide (default `32rem`),
  or as wide as its field, within the viewport. The grid fills the height
  its status line leaves, with rows as compact as a suggestion list's
  options at the field's density.
- d20ccb1: `forms.css` styles a lookup with several values: its code box
  (`gridkit-forms-lookup-code`) shares the line after the chips as a select's
  search box does, and each chip's record description
  (`gridkit-forms-lookup-chip-description`) follows its code, muted and cut
  with an ellipsis. In display mode a lookup's code sits beside its
  description fields, which lose the box's height.
- 66c5f18: `forms.css` styles a lookup's picker dialog: a modal panel
  (`gridkit-forms-lookup-dialog`) centred over a backdrop
  (`gridkit-forms-lookup-backdrop`) and filling a small screen, with its
  title, search fields (`gridkit-forms-lookup-search`), the grid area
  (`gridkit-forms-lookup-grid`) taking the height left, the chosen strip
  (`gridkit-forms-lookup-chosen`) and the footer with its message and the
  Cancel and Choose buttons (`gridkit-forms-lookup-dialog-button`, Choose
  filled as a picker's choice). A failed load shows its message and Retry
  (`gridkit-forms-lookup-grid-failed`, `gridkit-forms-lookup-grid-retry`).
  Three new tokens: `--gridkit-forms-lookup-dialog-width` (default `64rem`)
  and `--gridkit-forms-lookup-dialog-height` (default `40rem`) bound the
  dialog, and `--gridkit-forms-lookup-backdrop` colours the backdrop. The
  dialog follows a pinned colour scheme as a picker popup does, and keeps
  its edge in forced colours.
- d20ccb1: `forms.css` styles the lookup input (`gridkit-forms-lookup`): the code box
  (`gridkit-forms-lookup-code`) with its focus ring and placeholder as a text
  box's, the suggestions popup (`gridkit-forms-lookup-popup`) and its density
  as a select's, and the read-only description fields
  (`gridkit-forms-lookup-descriptions`, each `gridkit-forms-lookup-description`
  with its `-label` and `-value`) beside the code, wrapping under it when the
  row runs out of room. The new token
  `--gridkit-forms-lookup-description-min-width` (default `6rem`) sets how
  narrow a description gets before the fields wrap.
- e8a7c5d: `forms.css` styles the forms packages' masked input
  (`gridkit-forms-masked-input`, its control
  `gridkit-forms-masked-input-control`) in the box every text input shares.
  The mask is always written left to right, so the text sits at the field's
  start by the field's direction, in tabular figures; `is-monospace` sets
  the control in `--gridkit-forms-mask-font-family` (the system's monospace
  fonts by default), so the slots line up down a column of fields.
- 5b83386: `forms.css` styles the forms packages' number inputs. A number input
  (`gridkit-forms-number-input`, with `gridkit-forms-percent-input` beside it
  for a percentage) draws the text input's box; its number sits at the box's
  end in tabular figures (the start with `is-align-start`), on the side the
  field's direction gives even when the control itself is left to right. The
  currency sign, percent sign or unit beside it
  (`gridkit-forms-number-input-affix`) is in the muted text colour, or
  `--gridkit-forms-affix-color` when set. Stepper buttons
  (`gridkit-forms-stepper-button`) sit inside the box against its edge:
  stacked in a column `--gridkit-forms-stepper-width` wide (20px by default)
  at the end with `is-stepper-end`, or one at each end with
  `is-stepper-split`, divided from the text by a line, on the muted surface
  when hovered and in the muted text colour when `is-disabled`. Under a
  coarse pointer the stacked buttons sit side by side, each at least 24px;
  under forced colours they draw in `CanvasText`, and `GrayText` when
  disabled.
- 351025c: `forms.css` styles the forms packages' number range input
  (`gridkit-forms-number-range-input`). Its two ends share one box
  (`gridkit-forms-range-control`, beside `gridkit-forms-control`), each a
  number control (`gridkit-forms-range-start`, `gridkit-forms-range-end`)
  sharing the room and shrinking to three characters before the box would
  wrap, with the separator (`gridkit-forms-range-separator`) between them,
  `--gridkit-forms-range-gap` on each side (the spacing unit by default).
  The span after the end (`gridkit-forms-range-span`) is muted, at the hint
  size. The numbers align as a number input's do, following the field's
  direction; under forced colours the separator and span draw in
  `CanvasText`.
- 9d949d2: `forms.css` styles the forms packages' period input
  (`gridkit-forms-period-input`), drawn as the segmented date inputs are,
  with its quarter and fiscal period segments (`is-quarter`, `is-period`)
  and its `Q`, `FY` and `P` prefixes as literals, and the duration input
  (`gridkit-forms-duration-input`, its control
  `gridkit-forms-duration-input-control`) in the box every text input
  shares, its digits in tabular figures so durations line up down a column
  of fields.
- 23395f6: What a picker has chosen is filled with a shade of the accent under light
  text: a calendar's chosen day and a range's two ends, the chosen month and
  year in its month view, the chosen period in a period picker and the
  chosen option in each time column. Two new tokens set the look:
  `--gridkit-forms-picker-selected-bg` (by default the accent made darker in
  light mode, so its text passes WCAG AA in every preset, and the accent in
  dark mode) and `--gridkit-forms-picker-selected-fg` (the accent's text
  colour). They used to take `--gridkit-selected-strong` in bold; the text is
  now in normal weight. Today's ring and the focus outline on a chosen day or
  period are drawn in its text colour, so they stay visible on the fill.
- 0429fe8: `forms.css` styles `TimeRangeInput` (`gridkit-forms-time-range-input`) as
  it styles the other ranges typed in segments, with the "+1" after an end on
  the next day (`gridkit-forms-range-next-day`) muted as the span is. A rule
  held as a range's value shows its name as a chip at the box's start
  (`gridkit-forms-range-rule`). A range's presets (`gridkit-forms-presets`,
  each a `gridkit-forms-preset`) sit before the calendar, no taller than its
  six weeks, or alone in their own popup (`gridkit-forms-presets-button`,
  `gridkit-forms-presets-popup`) where there is no calendar.

  A date, date-time or time range in a box too narrow for both ends no longer
  cuts its segments off: the ends keep their width, and the end, the span or
  the buttons wrap to a line of their own as the box grows. The buttons keep
  to the end of their line. In forced colours the "+1" and the rule chip's
  border are drawn in the text colour.

- 86602bd: `forms.css` styles a multiple `Select`'s chips (`gridkit-forms-chips`,
  `gridkit-forms-chip` with its label and remove button, and
  `gridkit-forms-chips-more` for the "+3" after them): kept to one line while
  `is-collapsed`, the chips past the ones that fit (`is-overflow`) laid out
  but unseen, and wrapping otherwise. Three tokens set them:
  `--gridkit-forms-chip-bg` (the muted surface by default),
  `--gridkit-forms-chip-radius` and `--gridkit-forms-chip-gap`. A chip's
  remove button is at least the minimum target size on a touch screen.

  An option list styles the rows that act (`is-action` with `is-select-all`,
  `is-create` or `is-retry`), fades older options shown while newer ones load
  (`is-stale`), and its status line marks `is-loading`, `is-error` and
  `is-hint`. A chosen option whose label is loading is muted
  (`is-resolving`), and one its source no longer has is struck through
  (`is-missing`).

- 86602bd: `forms.css` styles the forms packages' `Select`. Its control fills the box
  like a text control's, with the box's focus ring: a button showing the
  chosen label on one line, cut with an ellipsis, or the placeholder in the
  muted colour, with a chevron at its end that takes the accent while the
  list is open, or a search box with a chevron button
  (`gridkit-forms-choice-button`) styled like the clear button. The popup
  (`gridkit-forms-select-popup`) is at least as wide as the field and grows
  to fit its options up to `--gridkit-forms-popup-max-width`, its list
  scrolling past `--gridkit-forms-popup-max-height`. Options take
  `--gridkit-forms-option-padding-x` and `--gridkit-forms-option-padding-y`
  (halved at compact density, one and a half times at comfortable), the
  active one `--gridkit-forms-option-active-bg`, the chosen one a tick in the
  accent; group headers are small muted text, multi-column options line up
  under a header row that stays at the top as the list scrolls, and the part
  of a label that matches a search is drawn in
  `--gridkit-forms-match-font-weight` on `--gridkit-forms-match-bg`. Under
  forced colours the active option takes the system's highlight; on a touch
  screen options are at least the minimum target high.

  The seven tokens are new, in the `forms` group, and `forms.css` now
  declares `--gridkit-group-font-weight` with the default `styles.css` gives
  it.

- eccea69: `forms.css` styles the forms packages' form structure: a form, a
  fieldset and a section's body stack their parts; a section has a titled
  header over a line and, when collapsible, a chevron that turns while it is
  closed (without a transition under `prefers-reduced-motion`); a layout lays
  fields out in up to four columns that drop to fewer as it narrows (fixed
  breakpoints at 32rem, 48rem and 64rem, through container queries), with
  spans that never take more columns than there are, and stacks start labels
  on top below 30rem; a field group puts its inputs side by side; and a
  message summary is a panel edged in its most serious severity's colour,
  listing links to the fields. It now also declares `--gridkit-border-width`,
  `--gridkit-radius`, `--gridkit-control-radius`, `--gridkit-focus-ring-width`
  and `--gridkit-focus-ring` with the grid's defaults, so it still works
  alone.
- 815ede2: `forms.css` styles the forms packages' text inputs. A text control sits in
  a box (`gridkit-forms-control`) as tall as its density picks (24px compact,
  32px standard, 40px comfortable by default, read from
  `--gridkit-forms-control-height`, `-compact` and `-comfortable`), with a
  border in the muted text colour, at 3:1 or more against the surface in
  every preset. While the field shows a message the border and the focus
  ring take the colour of the most serious one: error, warning, info or
  success. Read-only and disabled boxes sit on the muted surface. The box
  holds a prefix and a suffix, a clear button, a password's reveal button and
  a spinner that turns while the input loads (a still ring under
  `prefers-reduced-motion`); a counter shows under it. A multiline input's
  textarea has a line height of 1.5 and rests a floating label on its first
  line, a search input shows a search icon and hides the browser's own clear
  button, and an upper-cased input shows its text upper-cased. Under forced
  colours an error or warning box keeps a thicker border; under a coarse
  pointer the icon buttons are at least 24px. It now also declares
  `--gridkit-icon-size` with the grid's default, so it still works alone.
- 7bb8748: `forms.css` styles the forms packages' time columns and period picker. A
  time input's popup (`gridkit-forms-time-popup`) sets its columns
  (`gridkit-forms-time-columns`) side by side, each
  `gridkit-forms-time-column` a list seven options high that scrolls on its
  own; a `gridkit-forms-time-option` takes the strong selected colour in bold
  while chosen (`is-selected`), as a chosen day does, and fades when out of
  range (`is-disabled`). A date-time input's popup sets the columns beside its
  calendar (`gridkit-forms-date-time-picker`), wrapping below it on a narrow
  page. A picker's buttons ("Now", "Done") sit at its end in
  `gridkit-forms-picker-footer`, each a `gridkit-forms-picker-action` with a
  line round it. A period input's picker (`gridkit-forms-period-picker`) has
  the calendar's header look for its year and buttons and a grid of periods,
  three to a row or two for quarters (`is-two-columns`), each chosen, today's
  and out-of-range state drawn as a calendar day's; a fiscal month's calendar
  month (`gridkit-forms-period-picker-hint`) is muted. Under forced colours
  the chosen option is `Highlight`, today's period outlined and disabled ones
  `GrayText`; on a touch screen options and buttons are at least 44px tall.
- b43284a: `forms.css` styles the forms packages' checkboxes and switches. Each sits
  on a row as tall as a text box of its density, the native control laid
  transparent over the whole row so the label is part of what a press hits.
  A checkbox's box is drawn as the grid draws its own checks: an outline in
  the muted text colour, filled with the accent and ticked (or marked with a
  dash when mixed) in `--gridkit-accent-fg` when checked. A switch's track is
  1.75 times as wide as it is tall, muted when off and the accent when on,
  and its thumb moves to the inline end when on, so it follows `dir`. The box
  border and the track border, and their focus rings, take the colour of the
  most serious message shown. Under forced colours both draw in system
  colours, under `prefers-reduced-motion` they stop animating, and under a
  coarse pointer each row is at least 24px in both directions. It now also
  declares `--gridkit-accent-fg` with the grid's default, so it still works
  alone.
- f179192: `forms.css` declares its 25 `--gridkit-forms-*` tokens on `:where(:root)`
  at their defaults, where its rules used to read them with a fallback, and
  `tokens.json` lists them in a new `forms` group, after `details`; the
  schema stays at version 1. They cover the control heights at each density,
  the control's padding, background and border, the stepper's width, the
  range gap, the date segments' focus and placeholder colours, the masked
  field's monospace font, the calendar's cell size and range colour, the
  checkbox's and switch's sizes and the switch's track, the label column and
  the floating label's timing, the form's row and column gaps, the section
  title's size and weight, and the touch target size. Each colour is a
  `-light`/`-dark` pair like the palette's, registered as a Tailwind colour
  (`bg-gridkit-forms-control-bg`), and `presets/default.css` lists every one.
  The defaults are the values the rules fell back to, so nothing looks
  different, with one exception: a `FormSection` outside a `Form` now takes
  `--gridkit-font-size` itself, as a form does, so text placed directly in it
  follows that size rather than the page's.
- 48aa55a: `forms.css` styles `TransferList` (`gridkit-forms-transfer-list`): its two
  lists drawn as list boxes under their titles and counts, with the icon
  buttons between them (`-action`) drawn as a toggle group's, and the order
  buttons under the chosen list. The root is a size container, so below a
  width of 30rem the lists stack and the buttons lie in a row between them,
  their arrows turned to point down and up; in a right-to-left page they
  point the other way. While a row is dragged it fades (`is-dragging`) and a
  line in the accent marks where it would land (`is-drop-before`,
  `is-drop-after`), drawn in `Highlight` in forced colours. Under a coarse
  pointer each button is at least the minimum target size.
- 48aa55a: `forms.css` styles `TreeSelect` (`gridkit-forms-tree-select`): its control
  as a `Select`'s, and its popup's tree (`gridkit-forms-tree`) as an option
  list, each node (`-tree-item`) indented by its level times the new
  `--gridkit-forms-tree-indent` token, with its expander (`-tree-item-toggle`),
  which turns down as the node opens and points the other way in a
  right-to-left page, its tick and its label. The row under a node whose
  children load is muted (`is-pending`). In forced colours the active node
  is drawn in `Highlight`, and under a coarse pointer each node and expander
  is at least the minimum target size.
- eccea69: Three new palette colours for messages of each severity, beside
  `--gridkit-error`: `--gridkit-warning` (the accent turned amber),
  `--gridkit-success` (the accent turned green) and `--gridkit-info` (the
  accent), each a `-light`/`-dark` pair like the other colours, with
  `bg-gridkit-warning` and the rest as Tailwind utilities. They follow a
  preset's accent, and fall back to the text colour where relative colour
  syntax is unsupported, as `--gridkit-error` does. The default preset lists
  them; the grid's own styles do not change.
- 0ebd2f9: New entry `@gridkitjs/theme-css/forms.css`, the plain-CSS copy of the
  Tailwind theme's forms stylesheet for the upcoming GridKit forms packages.
  It declares the palette with the grid's defaults and follows
  `prefers-color-scheme` and `.gridkit-light`/`.gridkit-dark` as `styles.css`
  does, so it works alone or beside `styles.css`, in either order. Its tokens
  sit on `:where(:root)`, so a preset or your own `:root` overrides win
  wherever they are loaded. `styles.css` is unchanged.
- ce173b1: Breaking: the grid's inputs are drawn by the forms stylesheet, with borders
  at about 3:1 contrast, 32px controls, the forms focus ring and states. The
  grid's own rules for those boxes are gone: the toolbar's search box, the
  column chooser's search box, checkboxes and list, the pager's page-size
  select, the filter menu's operator, value boxes (with the red border of
  one marked `[aria-invalid="true"]`) and And/Or radios, and the excel
  editor's search box, "Select all" and checklist, with its drawn checkboxes
  and the slim scrollbar it had.
  `.gridkit-toolbar-search` keeps only its width, `.gridkit-column-chooser-list`
  only its height (`--gridkit-column-chooser-max-height`),
  `.gridkit-filter-menu-checklist` only its height
  (`--gridkit-filter-checklist-height`), and
  `.gridkit-column-chooser-option`, `.gridkit-filter-menu-combinator-option`,
  `.gridkit-filter-menu-option` and `.gridkit-filter-menu-option-check` are
  gone.

  **Before:** an override such as `.gridkit-toolbar-search { border-color: … }`,
  `.gridkit-column-chooser-option:hover { … }` or
  `.gridkit-grid-pager-page-size select { … }` restyled the box or the row, and
  `.gridkit-filter-menu-operator { … }` the operator's native select,
  `.gridkit-filter-menu-value[aria-invalid="true"] { … }` a value box marked
  invalid, and `.gridkit-filter-menu-option[aria-checked="true"] { … }` a
  checked value.

  **After:** `.gridkit-toolbar-search`, `.gridkit-filter-menu-value` and
  `.gridkit-filter-menu-search` reach the `<div>` around the box, not the box,
  and the others nothing; an invalid value box is
  `.gridkit-forms-control.is-error`, and a checked value
  `.gridkit-forms-option[aria-checked="true"]`.

  **To migrate,** set the `--gridkit-forms-control-*` tokens, or style the
  `gridkit-forms-*` classes (`.gridkit-toolbar .gridkit-forms-control`,
  `.gridkit-column-chooser .gridkit-forms-option`,
  `.gridkit-grid-pager-page-size .gridkit-forms-control`,
  `.gridkit-filter-menu .gridkit-forms-control`,
  `.gridkit-filter-menu-checklist .gridkit-forms-option`).

- 06fabd4: The forms stylesheet styles a lookup's open-record link
  (`.gridkit-forms-lookup-record-link`), a square icon as tall as the box
  beside it; the picker dialog's New button, with a spinner while its
  record is awaited; and a line under a lookup's recent values, setting
  them off from the other suggestions.
- 8dedcf0: `forms.css` styles `.gridkit-forms-lookup-grid-frame`, the element around a
  lookup's picker and dropdown grids, which fills the dialog or the dropdown
  and passes the room on to the grid. The rules that sized the grid's
  `.gridkit-data-grid-viewport` as a direct child of
  `.gridkit-forms-lookup-grid` and `.gridkit-forms-lookup-dropdown-content`
  now target it inside the frame.
- ce173b1: `styles.css` now includes the forms stylesheet, which draws the grid's inputs; a grid app keeps its one import. An app that also imported `forms.css` can drop that import:

  ```css
  /* Before */
  @import "tailwindcss";
  @import "@gridkitjs/theme-tailwind/styles.css";
  @import "@gridkitjs/theme-tailwind/forms.css";

  /* After */
  @import "tailwindcss";
  @import "@gridkitjs/theme-tailwind/styles.css";
  ```

  Left in, the second import loads the forms rules twice, which draws the same but costs bytes. `@gridkitjs/theme-css/styles.css` imports `./forms.css` from beside it the same way; loaded through a `<link>`, that is one more request, and a bundler inlines it.

  A forms popup (a select's list, a date picker, a field's help) sits at the grid's overlay level, z-index 60 where it was 50, so one opened from a grid menu draws above it.

### Patch Changes

- d5ed2d2: Under forced colours, a calendar's chosen day and a range's two ends draw in
  the system's `Highlight` and `HighlightText`, as the days between the ends
  already did, instead of keeping the accent fill of
  `--gridkit-forms-picker-selected-bg`; a chosen today drops the accent rings
  and keeps its outline.
- 47c8e47: In forced colours, the rows chosen in a lookup's picker dialog and dropdown
  grid are marked with the system's selection colours, as a list's chosen
  option is. Before, the grid's own selected fill was dropped with the other
  colours, and a chosen row looked like any other.
- f179192: Under a relative `--gridkit-font-size`, such as a preset's `0.875em`, a
  `DateInput`, `TimeInput`, `DateTimeInput`, `PeriodInput`, `Calendar` or
  `RangeCalendar` inside a field or a form keeps the size it inherits, as the
  other inputs do, rather than shrinking it a second time, and the months of a
  `RangeCalendar` stay the size of the calendar around them.
- 28ac4c9: `forms.css` no longer shrinks text again at each level when
  `--gridkit-font-size` is relative, as the Spreadsheet preset's `0.875em`
  is. Only the outermost forms element (a form, a field, a text or search
  input, a message summary) takes the token; the ones inside it keep the size
  they inherit, so a field's label and its control's text match, and section
  and summary titles scale from the form's text.
- d5ed2d2: The focused segment of a date, time or period field reads at AA contrast in
  the light scheme: `--gridkit-forms-segment-active-bg` now defaults to a
  shade of the accent, `oklch(from var(--gridkit-accent-light) calc(l - 0.06)
c h)`, the fill a picker's chosen day uses, where it was the accent itself
  (3.99:1 against its text in the default preset). The dark default is
  unchanged. The default preset's file lists the new value.
- bbb47c5: `forms.css` pins the forms' visually hidden text (`gridkit-forms-sr-only`,
  such as a message's "Error:" prefix or a hidden label) to the start corner
  of its containing block. Before, it stayed at the place it would have had in
  the flow. Inside an app's own scroll container with no positioned ancestor,
  that place could be thousands of pixels down the page, so the page grew a
  second, empty scroll.
- bbb47c5: `forms.css` stops a time picker's columns and a calendar's year list from
  scrolling sideways. Where scrollbars take room, as they do on Windows, the
  vertical scrollbar squeezed the options and the list grew a horizontal
  scrollbar under them. The lists now scroll only up and down, with room kept
  for the scrollbar beside the options (`scrollbar-gutter: stable`).
- 8dedcf0: In forced colours, a `DataGrid`'s selected rows, cells and column headers
  are drawn in the system's `Highlight` and `HighlightText`, hovered or not,
  pinned cells included. Before, the grid's selected fill was dropped with the
  other colours, and a selected row looked like any other. The lookup's grids
  use this rule in place of the one `forms.css` had for their chosen rows.
- 28ac4c9: The Spreadsheet preset sets `--gridkit-info` to its accent turned blue.
  Its accent is green, so information messages were the same colour as
  success ones.
- 734f5a7: The default light accent, `--gridkit-accent-light`, is a little darker:
  `oklch(0.56 0.17 255)` where it was `oklch(0.6 0.17 255)`. Text in
  `--gridkit-accent-fg` on the accent (a `bg-gridkit-accent
text-gridkit-accent-fg` button) measured 3.99:1 and failed WCAG AA's 4.5:1
  for body text; it now measures 4.71:1. The error, warning and success colours,
  which take the accent's lightness, darken with it. Every preset keeps
  `accent-fg` on `accent` at 4.5:1 in both modes (7:1 for High contrast).

## 0.4.0

### Minor Changes

- c5d32e7: The stylesheet draws an empty grid's message (`.gridkit-grid-empty-row`): muted, centred text at least `calc(var(--gridkit-spacing) * 24)` tall. `.gridkit-grid-empty-content` sticks to the start edge and is as wide as the scroll area's inside, from the `--gridkit-empty-width` the grid sets on it, so the message stays in view and centred while a wide grid scrolls sideways.
- b292ac6: The stylesheet draws a loading grid's overlay (`.gridkit-grid-loading-overlay`): a translucent layer in the surface colour over the body, above pinned cells and under the sticky header and footer, with its message (`.gridkit-grid-loading-overlay-content`) centred in the rows in view. The message sticks under the header at the start edge, as wide as the scroll area's inside from the `--gridkit-loading-width` the grid sets on it, so it stays in view however the body scrolls. Over a body with no rows (`.is-empty`) the overlay is as tall as the empty message. `.gridkit-data-grid-body` is now `position: relative`, the box the overlay covers.

## 0.3.0

### Minor Changes

- e4bb289: Each cell draws its own borders: the grid's tables use `border-collapse:
separate` with `border-spacing: 0`, where they used `border-collapse:
collapse`. Lines stay where they were, and column positions and widths are
  unchanged, but a body row under `borders="horizontal"` or `"all"` is half a
  pixel taller (41px where it was 40.5px at the default sizes), as the whole
  row line now sits inside the row.

  Custom CSS that draws a border on every side of every cell now shows doubled
  lines between cells, since two neighbouring cells no longer share one. Draw
  each seam from one side, as the theme does: a `border-bottom` for the line
  between rows and a `border-inline-end` for the line between columns, leaving
  out the last row and the last column.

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

- a39e9d6: The grid's stylesheet mirrors in a right-to-left page. Under `dir="rtl"`,
  column borders, the resize handle, the sort and filter toggles, the group
  toggle's spacing, the resize and drop lines and the group-by bar's drop
  marks sit on the mirrored side, and the group row's triangle and the menus'
  submenu and back chevrons point the other way. The grid follows the `dir`
  attribute it inherits; setting only the CSS `direction` property mirrors the
  layout but not the lines and chevrons, which use `:dir(rtl)`. Left-to-right
  pages are unaffected: they render exactly as before.
- e4bb289: The stylesheet draws pinned columns. A cell marked `is-pinned-start` or
  `is-pinned-end` sticks to that edge of `.gridkit-data-grid-tables` at the
  `--gridkit-pin-offset` it carries, in the header, the rows, the footer and
  group summary rows, while the other columns scroll under it. Pinned cells are
  opaque in every row state: they show their row's colour (stripe, hover,
  selection, group summary, header, footer, or a class of your own) over the
  surface colour, never the cells scrolled underneath; a row's background image
  does not carry into them. The `is-pinned-edge` cell beside the scrolling
  columns draws a divider in `--gridkit-line`, under any `borders` setting, and
  the column before the end divider leaves out its own line so the two never
  double, even with no column left between the two edges. Printing the page puts pinned columns back in their own places.

  A group row's label now sticks to the start edge in every grid, so it stays
  in view however far a wide grouped grid scrolls sideways.

### Patch Changes

- f502536: A cell that keyboard focus moves to, or that `scrollToColumn` scrolls to, is
  no longer left partly under a pinned column. The stylesheet gives every
  unpinned header and body cell a `scroll-margin-inline` of the pinned columns'
  widths at each edge, and `createGridFocus` now scrolls a header cell to the
  `nearest` edge after a key moves focus to it, as it already did for body
  cells; Chromium and WebKit left a header cell where focus found it.
- 7b62693: A header's sort, filter and group toggles can be found and tapped on a touch
  screen. On a screen that cannot hover (`hover: none`) they show at rest, where
  before they appeared only on hover or keyboard focus. On a coarse pointer
  (`pointer: coarse`) each toggle and the resize handle take a 24 by 24 pixel
  target, the toggles sit side by side clear of the handle, and the label keeps
  clear of the toggles. Desktop rendering is unchanged.

## 0.2.0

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

## 0.1.0

### Minor Changes

- 432b82f: Theme presets: ready-made themes you import after the stylesheet to restyle
  the grid, its menus included, in one line. They are the same files
  `@gridkitjs/theme-tailwind` ships.

  ```css
  @import "@gridkitjs/theme-css/styles.css";
  @import "@gridkitjs/theme-css/presets/spreadsheet.css";
  ```

  Each preset sets theme tokens on `:root` and nothing else, in light and dark
  mode: `spreadsheet.css`, `comfortable.css`, `high-contrast.css` and
  `midnight.css`. `default.css` sets every token to its default, as a template
  to copy for a theme of your own: change what you want, and delete the lines
  you keep. `@gridkitjs/theme-css/presets/index.json` lists the presets with an
  `id`, `label`, `description` and `file` each, for tools that offer a choice
  of them.

- 680515a: New package: `@gridkitjs/theme-css`, the grid's stylesheet as plain CSS for
  apps without Tailwind. It is generated from `@gridkitjs/theme-tailwind`, so
  it has the same rules, theme tokens, defaults and class names. Import it
  once, before your own CSS:

  ```css
  @import "@gridkitjs/theme-css/styles.css";
  ```

  Dark mode follows `prefers-color-scheme`. An app with its own theme switch
  puts `.gridkit-light` or `.gridkit-dark` on `<html>`, or on any ancestor of
  a grid, to override it.

### Patch Changes

- 680515a: The grid no longer relies on Tailwind's Preflight. It sets
  `box-sizing: border-box` on itself, its menus and its drag ghosts, and its
  buttons and inputs take the surrounding font, so it draws the same in an app
  with Preflight turned off. With Preflight on, nothing changes.

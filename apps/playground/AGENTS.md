# playground

The Vite app GridKit is developed against, and the home of the Playwright
component tests for `@gridkitjs/react`, `@gridkitjs/dom`,
`@gridkitjs/forms-dom`, `@gridkitjs/forms`, `@gridkitjs/forms-lookup`,
`@gridkitjs/forms-react-hook-form` and `@gridkitjs/forms-tanstack-form`.
Private, never published, so it needs no changeset.

## Layout

| Path                                        | What it holds                                                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/App.tsx`                               | The grid page `pnpm dev` serves at `/`, built from the grids in `src/demos/`.                                                                                      |
| `src/index.css`                             | Tailwind plus `@gridkitjs/theme-tailwind/styles.css`, which includes `forms.css`, as an app with a grid and forms loads them, shared with the tests.               |
| `src/PresetSwitcher.tsx`                    | Picks a theme preset; `?preset=<id>` links to one.                                                                                                                 |
| `src/presets.ts`                            | The theme's presets and `usePresetStyle`, which loads one after the stylesheets.                                                                                   |
| `src/Walkthrough.tsx`                       | One grid alone on a page: `/?demo=tour`, `grouped`, `pinned`, `server`, `editing`, `pdf` or `shared-fields` (a form beside it, under a locale switch), `&dir=rtl`. |
| `forms.html`, `src/forms/`                  | The [forms page](#forms-page) at `/forms.html`: page controls, an event log and one section per forms component.                                                   |
| `lookup.html`, `src/lookup/`                | The [lookup page](#lookup-page) at `/lookup.html`: the same controls and event log, with lookups on a slow record source.                                          |
| `form-libraries.html`, `src/formLibraries/` | The [form libraries page](#form-libraries-page) at `/form-libraries.html`: the same controls and event log, with an order form bound to each form library.         |
| `app.html`, `src/app/`                      | The [app page](#app-page) at `/app.html`: an orders back office, the grid and an order form beside it, as an app would build them.                                 |
| `src/recipes/`                              | The code samples of the forms recipes (`packages/forms/docs/recipes/`), never rendered: see [Recipe samples](#recipe-samples).                                     |
| `tests-ct/`                                 | Playwright component tests, one spec file per area.                                                                                                                |
| `tests-ct/support/`                         | Test-only grids and harnesses the specs mount, plus coverage setup.                                                                                                |
| `playwright/index.tsx`                      | The component-test entry; it imports `src/index.css`.                                                                                                              |
| `playwright-ct.config.ts`                   | The suite's config: the browsers and phones, the Vite plugins, coverage.                                                                                           |

Packages resolve to source, so editing a package hot-reloads the app; run it
from the repo root with `pnpm dev` (see the root
[Development](../../AGENTS.md#development) section).

## Forms page

`forms.html` is a page of its own, a second Vite entry that `vite build`
builds beside `index.html`. It loads `@gridkitjs/theme-tailwind/forms.css`
and the forms packages alone, never `styles.css` or a grid package (ESLint
refuses a grid import under `src/forms/`), so it shows the forms work
without the grid.

**Every forms component gets a section on this page showing every state it
has, wired to the event log.** A section is a component in
`src/forms/demos/`, wrapped in `DemoSection` and listed in
`FormsPlayground.tsx`. It reads the page controls with
`usePlaygroundSettings()` (preset, colour scheme, right to left, density,
mode, `disabled`, `readOnly`, locale) and passes them to what it shows; the
page itself applies the preset, the colour scheme, `dir`, `lang` and the
floating label's look (the theme's `gridkit-forms-floating-above`) to the
document, and gives every section the locale, density and message timing
(`showMessages`) through a `FormsProvider`, so a section passes none of
them. It reports events through `useEventReporter("<component>")`:
`onChange={reporter("onChange")}` logs each call with its `value`,
`previousValue`, `text`, `source`, `trigger` and native event type, so a
forms event object goes in as it is. The controls keep their choices in the
URL, so a combination can be linked to.

The View control (`?view=choices`) swaps the sections for
`src/forms/ChoiceInputsView.tsx`: every choice input in one `Form` laid out
with `FormLayout`, under the same controls, for comparing them side by side.
`?view=numbers` does the same for every number and mask input, in
`src/forms/NumberInputsView.tsx`, and `?view=dates` for every date, time,
period, duration, calendar and date range input, in
`src/forms/DatesView.tsx`. A new choice, number or date input joins its
view as well as getting its own section.

`tests-ct/forms-playground.spec.tsx` checks the page's controls and log.
The component-test build generates no Tailwind utilities, so it reads a
utility class where the page would show a size.

## Lookup page

`lookup.html` is a third Vite entry, for `@gridkitjs/forms-lookup`. It
reuses the forms page's controls, settings and event log from `src/forms/`,
and loads the grid, which the lookup's picker draws. Its demos live in
`src/lookup/demos/`: `CustomerLookupDemo` types codes, with a toggle that
draws the descriptions as fields, `CustomerPickerDemo` chooses from
the picker's grid in client and server mode, `CustomerDropdownDemo`
shows the suggestions as a grid in the dropdown (`dropdown="grid"`) over
a list in the page and over a server, `PlacesLookupDemo` is a
city lookup filtered by a country lookup, both with recent values on, and
`CustomerActionsDemo` creates records from the suggestions and the
picker's New button, and opens the chosen one.
`src/lookup/records.ts`
holds the customer records, `createRecordSource`, a server over them that
answers after a delay and logs each request, and `createCustomerLoad`, a
picker's server-mode `load` over them that logs each query, with
`customerColumns` for its grid. `src/lookup/places.ts` holds the
countries and cities, `createCitySource` and `createCityLoad`, which
answer within the country their filters name and log it with each
request. `tests-ct/support/forms/LookupHarness.tsx`,
`MultiLookupHarness.tsx`, `LookupGridHarness.tsx`,
`LookupFiltersHarness.tsx`, `LookupRecentHarness.tsx`,
`LookupActionsHarness.tsx` and `LookupDropdownHarness.tsx` (which adds a
source of 10,000 records for the dropdown grid's timing) mount them too.
`src/lookup/demos/lookupLog.ts` wires a demo's lookup to the event log.

## Form libraries page

`form-libraries.html` is a fourth Vite entry, for the form-library
adapters. It is a page of its own because its forms hold a lookup, which
needs the grid that `/forms.html` must not load, and so the other pages
never bundle a form library. It reuses the forms page's controls,
settings and event log from `src/forms/`, and loads the grid's
stylesheet, which includes the forms'.

**Every adapter gets a demo here: the same order form, bound through
it.** `src/formLibraries/order.ts` holds what the demos share: the
`Order` type and its starting values, the options, the `required` texts,
`overCreditLimit` (Price's warning rule, read through each adapter's
`useFormWarnings` and `store.check()` at Save),
`useAccountSource` (the account lookup's server over the customer
records of `src/lookup/records.ts`, slow on demand) and `useOrderLog`,
which hands each field's binding handlers that report to the log under
the field's label, and reports a submit let through or refused. A demo
(`ReactHookFormDemo.tsx`, `TanStackFormDemo.tsx`) is a `DemoSection`
drawing the order's fields (text, number, amount, date, date range,
select, multiple select, checkbox and lookup) in a `<Form noValidate>`
under the page's mode, marked fields, `readOnly` and `disabled`, with
Save, Reset and the submitted values below. Each form's `MessageSummary`
takes a title naming its library, since two summaries on one page are
landmarks that need names of their own. `FormLibrariesPlayground.tsx`
lists the demos; `?demo=react-hook-form` or `?demo=tanstack-form` shows
one alone. `accessibility.spec.tsx` scans the page with every form's
errors and Price's warning showing. The adapter's own behaviour is
tested through the harnesses in `tests-ct/support/formLibraries/`, never
through the page.

Below them are the recipes with behaviour worth seeing, from
`packages/forms/docs/recipes/`: `FieldArraysDemo.tsx` (`?demo=field-arrays`),
order lines in a TanStack Form array field added, moved and removed, and
`ServerErrorsDemo.tsx` (`?demo=server-errors`), a react-hook-form order
whose stand-in server refuses a quantity over the stock on its field and a
closed customer's account for the whole order. `forms-recipes.spec.tsx`
tests both through the page, mounting it with `?demo=` set so only that
demo shows, and `accessibility.spec.tsx` scans them with their errors
showing.

## App page

`app.html` is a fifth Vite entry: one screen built the way a product team
would build it on GridKit, where the other pages show one feature at a
time. It loads the grid's stylesheet, which includes the forms', and has
no page controls or event log: its header holds the language (`en-US` or
`de-DE`, given to the grid's `locale` and a `FormsProvider` alike), the
theme preset (from `src/presets.ts`) and the colour scheme, kept in the
URL under the forms page's names (`?locale=de-DE&scheme=dark&preset=…`)
by `appSettings.ts`, so a reload or a link keeps them.

`src/app/orders.ts` holds the `Order` type and one `FieldDefinition` per
field, which `OrdersGrid.tsx` spreads into its columns and `OrderForm.tsx`
draws with `DefinedField`, so a cell and its field read, check and print a
value alike. `seedOrders.ts` makes 320 orders over the customers of
`src/lookup/records.ts` from a fixed seed, the same on every load. The
grid searches, filters (a checklist, or conditions for amounts and
dates), sorts, pins, groups by status, pages, totals in its footer and
exports to Excel. The view the user arranges is saved to `localStorage`
through `serializeGridState` (`savedView.ts`) and put back on mount, until
"Reset view". The detail panel (`OrderPanel.tsx`) follows `panelReducer`
in `panelState.ts`: `closed`, `viewing` (the form in display mode),
`editing`, `creating`, `saving` (a stand-in server's 400 ms, its timer
cleared on every exit), `confirmingDelete` and `confirmingDiscard`. The
form reports react-hook-form's `isDirty` into `editing` and `creating`;
choosing another row, a new order or Close from a dirty form goes to
`confirmingDiscard`, holding the form's state and where the user asked to
go, until they discard or keep editing. Either question takes focus, and
answered "no" gives it back to what held it before. While it is dirty,
`useUnloadGuard.ts` has the browser ask before the tab closes, as the
forms unsaved-changes-guard recipe does. The grid's row selection is the
panel's order. The form binds to react-hook-form through
`@gridkitjs/forms-react-hook-form`, with a customer `Lookup` and its
picker, a react-hook-form rule on Delivery and a credit-limit warning
through `useFormWarnings`.

`tests-ct/orders-app.spec.tsx` tests the page's flow by mounting
`OrdersApp`: searching and filtering, choosing, editing and saving an
order, a refused save, the warning, the German formats, a new order and a
delete, the saved view across a remount, the question unsaved changes
ask, and the language and colour scheme read from and written to the URL.
`accessibility.spec.tsx`
scans it with an error and a warning showing, light and dark.

## Recipe samples

`src/recipes/` holds every code sample of the forms recipes pages, one file
per sample, word for word as the page shows it (`fieldArraysRhf.tsx` is the
react-hook-form sample of `recipes/field-arrays.mdx`, `useLeaveGuard.ts`
the guard's hook), so the playground's `typecheck` and `lint` check them
against the packages' source on every run. Nothing renders them. Change a
sample in its file and its page together. `zod` and `@hookform/resolvers`
are dev dependencies for the schemas samples.

## Component tests

The suite in `tests-ct/` mounts `DataGrid` in isolation through
`@playwright/experimental-ct-react` rather than through the playground's own
demo (`App.tsx`), against the real `theme-tailwind` stylesheet so measured
widths and paddings are real ones.

It runs in three desktop browsers, one Playwright project each: `chromium`
(Desktop Chrome), `firefox` (Desktop Firefox) and `webkit` (Desktop Safari).
Two phone projects with a touch screen, `chromium-touch` (Pixel 7) and
`webkit-touch` (iPhone 15), run only the tests tagged `@touch`, which the
desktop projects leave out; `touch.spec.tsx` holds them.

```bash
pnpm --filter playground test:e2e                     # run the suite in every project
pnpm --filter playground test:e2e --project=firefox   # one browser
pnpm --filter playground test:e2e:ui                  # same, with Playwright's UI
pnpm --filter playground test:e2e:coverage            # Chromium, instrumented; enforces 80% line/statement/function coverage over DataGrid/, dom, forms-dom, forms, forms-lookup, forms-react-hook-form and forms-tanstack-form
pnpm --filter playground exec playwright install chromium firefox webkit   # once, on a fresh machine
```

Coverage comes from the Chromium project alone. Each coverage file is named
by its test's id, which the three projects share, and one browser is enough
to measure what the tests reach. CI runs each project as its own job:
desktop Chromium with coverage, the others without, each retried once.

`test:e2e` is not part of `pnpm test` and does not run under `pnpm -r test`,
by design — it's a separate, slower check, invoked explicitly rather than on
every `pnpm test` (CI runs it as its own job, see the root
[Standards](../../AGENTS.md#standards) section).

`tests-ct/` holds one spec file per area — `rendering`, `column-resize`,
`keyboard-navigation`, `selection`, `row-virtualization` and so on — so add
to whichever one already covers the area being changed. A spec imports `test`
and `expect` from `./support/coverage` (the only way coverage is collected) and
mounts the grid with `mountGrid` from `./support/mountGrid`; copy the imports
of a neighbouring spec such as `keyboard-navigation.spec.tsx`.

### A test that passes in every browser

A test may differ per browser only where the browser itself differs, and
says why next to the difference. What the suite already handles:

- **Clipboard.** Playwright grants clipboard permissions in Chromium alone,
  so `clipboard.spec.tsx` asks for them there only. Firefox reads the real
  clipboard without them. WebKit refuses a read no user gesture started, so
  there the spec's `recordCopies` notes what the grid handed the browser to
  copy, and the spec reads that. Two tests of a copy the browser makes itself
  (text highlighted in a cell, a text field inside a cell) skip in WebKit
  with `NATIVE_COPY_UNREADABLE`: the grid hands over nothing to record.
- **Print.** No headless browser shows a print dialog, and each fakes it
  differently, so print tests stand in for it with
  `support/printRecorder.ts` in every browser.
- **Focus on click.** WebKit, like Safari, does not focus a button that is
  clicked. A harness button a test clicks and then expects focus on carries
  `tabIndex={0}`.
- **The mouse's `pointerId`.** Firefox numbers it from 0, Chromium and
  WebKit from 1. A test that names the mouse's pointer presses with
  `support/pressMouse.ts`, which returns the id the browser gave it.
- **Tab, then a scrolling key.** WebKit scrolls an element focused by Tab
  into view a frame later, undoing a scroll made straight after it. A test
  that Tabs into a scroll container and then presses a key that scrolls it
  (End in a long checklist) calls `waitForFocusReveal` from
  `support/focusReveal.ts` in between.
- **Typing a date.** WebKit on Linux sets a date field only from its
  picker and ignores typed digits, so a test that types into one skips
  there with `DATE_FIELD_TAKES_NO_TYPING`. WebKit on Windows takes typing.
- **Pixel widths.** `getBoundingClientRect()` can differ in the fifth
  decimal place for boxes of the same computed width. A test comparing
  widths rounds them first.
- **An input method.** Playwright drives one only in Chromium, through the
  DevTools protocol. `support/forms/compose.ts` composes there for real and
  dispatches the composition's events in Firefox and WebKit, so a forms
  composition test runs in all three.
- **Filling a forms field.** Playwright's `fill` enters text in Firefox
  as a composition committed in one step, whose `compositionend` comes
  before its last `input`. The forms handle that order, and
  `forms-events.spec.tsx` covers it; a forms test about something else
  types with `typeInto` from `support/forms/typeInto.ts`, so every browser
  sees keystrokes.
- **A refused submit.** Firefox shows a validation bubble under the first
  invalid field, browser chrome that Playwright's hit check can't see, and
  a click that lands on it never reaches the page. A test that refuses a
  submit and then clicks below the field moves focus off it first, which
  closes the bubble.
- **Dropping text.** Playwright cannot drag a text selection, and a
  dispatched `drop` inserts nothing, so a forms drop test dispatches the
  `beforeinput` and `input` a drop fires.

### A touch test

A touch test is tagged `@touch` (`touch.spec.tsx` tags its whole
`describe`), so it runs in the phone projects alone. Taps go through
`page.touchscreen.tap`, a real touch in both. Playwright has no touch that
rests or moves, so `support/touchscreen.ts` drives one through the DevTools
protocol, which only Chromium speaks: a long-press or a swipe skips in
`webkit-touch` with `TOUCH_DRAG_UNAVAILABLE`. A synthetic `pointerdown` is
no stand-in for a drag there, since pointer capture refuses a pointer the
browser never saw. The component-test page sets a `width=device-width`
viewport, as a real mobile page does, so a phone lays it out at its own
width rather than at 980px; desktop projects ignore it.

### Stale styles after a stylesheet edit

Playwright caches the component-test build in `playwright/.cache`. After
editing `packages/theme-tailwind/src/styles.css`, delete that folder before
`test:e2e`, or the run tests the old styles. `test:e2e:coverage` deletes it
on its own.

## Other commands

```bash
pnpm --filter playground typecheck
pnpm --filter playground lint        # src, tests-ct and playwright
```

[.claude/rules/docs.md](../../.claude/rules/docs.md#code-samples-and-style)
checks a docs code sample with these two.
